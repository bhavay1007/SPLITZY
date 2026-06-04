import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import crypto from 'crypto';
import twilio from 'twilio';

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email && !session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Connect to database
    await connectDB();

    // Parse request body
    let { phone } = await request.json();

    if (!phone) {
      return NextResponse.json(
        { error: 'Phone number is required' },
        { status: 400 }
      );
    }

    // Normalize phone number: remove spaces, dashes, parentheses
    phone = phone.replace(/[\s\-\(\)]/g, '');

    // Ensure phone number starts with + (E.164 format required by Twilio)
    if (!phone.startsWith('+')) {
      // If it doesn't start with +, check if it looks like a number without country code
      // Common patterns: 10-digit US number, 10-digit Indian number, etc.
      if (/^[1-9]\d{9,14}$/.test(phone)) {
        return NextResponse.json(
          { 
            error: 'Phone number must include country code. Format: +[country code][number]. Example: +919876543210 or +15551234567',
            details: 'Please add the country code prefix (e.g., +91 for India, +1 for US/Canada)'
          },
          { status: 400 }
        );
      }
      // Try to add + if it's missing
      phone = '+' + phone;
    }

    // Validate phone format (E.164 format: + followed by country code and number)
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone)) {
      return NextResponse.json(
        { 
          error: 'Invalid phone number format',
          details: 'Phone number must be in E.164 format: +[country code][number]. Examples: +919876543210 (India), +15551234567 (US)'
        },
        { status: 400 }
      );
    }

    // Find user
    const user = await User.findById(session.user.id).select('+phoneVerificationCode +phoneVerificationExpires');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Check if phone is already verified for this user
    if (user.phoneVerified && user.phone === phone) {
      return NextResponse.json(
        { error: 'This phone number is already verified' },
        { status: 400 }
      );
    }

    // Check if phone number is already in use by another user
    const existingPhoneUser = await User.findOne({ 
      phone: phone,
      _id: { $ne: user._id } // Exclude current user
    });

    if (existingPhoneUser) {
      return NextResponse.json(
        { 
          error: 'This phone number is already registered with another account',
          details: 'Each phone number can only be associated with one account'
        },
        { status: 400 }
      );
    }

    // Generate 6-digit verification code
    const verificationCode = crypto.randomInt(100000, 999999).toString();

    // Set expiration time (10 minutes)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Update user with verification code
    user.phone = phone;
    user.phoneVerified = false;
    user.phoneVerificationCode = verificationCode;
    user.phoneVerificationExpires = expiresAt;
    await user.save();

    // Send SMS via Twilio
    const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    let smsSent = false;
    let twilioError = null;

    if (twilioAccountSid && twilioAuthToken && twilioPhoneNumber) {
      try {
        const client = twilio(twilioAccountSid, twilioAuthToken);
        
        // Create a promise with timeout to prevent hanging on network errors
        const sendMessage = client.messages.create({
          body: `Your Splitzy verification code is: ${verificationCode}. This code will expire in 10 minutes.`,
          from: twilioPhoneNumber,
          to: phone,
        });

        // Add timeout (15 seconds)
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout: Unable to reach Twilio. Please check your internet connection.')), 15000);
        });

        await Promise.race([sendMessage, timeoutPromise]);

        smsSent = true;
        console.log(`✅ SMS sent successfully to ${phone}`);
      } catch (error: any) {
        twilioError = error;
        console.error('❌ Twilio SMS error:', error.message);
        console.error('Full error:', error);
        
        // Detect network/DNS errors
        const isNetworkError = 
          error.message?.includes('ENOTFOUND') ||
          error.message?.includes('getaddrinfo') ||
          error.message?.includes('ECONNREFUSED') ||
          error.message?.includes('ETIMEDOUT') ||
          error.message?.includes('network') ||
          error.message?.includes('timeout') ||
          error.code === 'ENOTFOUND' ||
          error.code === 'ECONNREFUSED' ||
          error.code === 'ETIMEDOUT';
        
        // Provide more helpful error messages
        let userFriendlyError = error.message || 'Failed to send SMS';
        
        if (isNetworkError) {
          userFriendlyError = 'Network error: Unable to connect to SMS service. Please check your internet connection and try again.';
        } else if (error.code === 21211) {
          userFriendlyError = `Invalid phone number format. Please use E.164 format with country code (e.g., +919876543210 for India, +15551234567 for US)`;
        } else if (error.code === 21408) {
          userFriendlyError = `Cannot send to this number. Please verify the number in Twilio Console (trial accounts) or check if international messaging is enabled.`;
        } else if (error.message?.includes('Invalid') || error.message?.includes('To')) {
          userFriendlyError = `Invalid phone number: ${phone}. Please ensure it's in E.164 format with country code (e.g., +919876543210)`;
        }
        
        // In development, log the code for debugging (only in console, not shown to user)
        if (process.env.NODE_ENV === 'development') {
          console.log('='.repeat(50));
          console.log('PHONE VERIFICATION CODE (Twilio failed, check console for code)');
          console.log('='.repeat(50));
          console.log(`Phone: ${phone}`);
          console.log(`Code: ${verificationCode}`);
          console.log(`Expires: ${expiresAt.toLocaleString()}`);
          console.log('Error Code:', error.code);
          console.log('Error Message:', error.message);
          if (isNetworkError) {
            console.log('⚠️ This appears to be a network connectivity issue.');
            console.log('Possible causes:');
            console.log('  - No internet connection');
            console.log('  - Firewall blocking Twilio API');
            console.log('  - DNS resolution failure');
          }
          console.log('='.repeat(50));
        }
        
        // Update error message for response
        twilioError.message = userFriendlyError;
      }
    } else {
      // Twilio credentials not configured
      console.warn('⚠️ Twilio credentials not found.');
      if (process.env.NODE_ENV === 'development') {
        console.log('='.repeat(50));
        console.log('PHONE VERIFICATION CODE (Twilio not configured)');
        console.log('='.repeat(50));
        console.log(`Phone: ${phone}`);
        console.log(`Code: ${verificationCode}`);
        console.log(`Expires: ${expiresAt.toLocaleString()}`);
        console.log('='.repeat(50));
      }
    }

    // If SMS was sent successfully, return success without dev code
    if (smsSent) {
      return NextResponse.json(
        {
          success: true,
          message: 'Verification code sent successfully to your phone',
          smsSent: true,
        },
        { status: 200 }
      );
    }

    // If Twilio failed or not configured, return error or dev code only in development
    if (process.env.NODE_ENV === 'development' && twilioError) {
      return NextResponse.json(
        {
          success: false,
          message: 'Failed to send SMS via Twilio.',
          error: twilioError.message,
          devCode: verificationCode, // Only show in dev if Twilio fails
          phoneNumber: phone, // Include the phone number for debugging
        },
        { status: 500 }
      );
    }

    // Production: Always require SMS
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { 
          error: 'Failed to send SMS. Please try again later or contact support.',
          smsSent: false,
        },
        { status: 500 }
      );
    }

    // Development fallback if credentials not set
    return NextResponse.json(
      {
        success: false,
        message: 'Twilio not configured. Please set TWILIO credentials in .env.local',
        devCode: process.env.NODE_ENV === 'development' ? verificationCode : undefined,
      },
      { status: 500 }
    );
  } catch (error: any) {
    console.error('Send verification error:', error);
    return NextResponse.json(
      { error: 'An error occurred while sending verification code' },
      { status: 500 }
    );
  }
}

