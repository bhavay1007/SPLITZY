import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { rateLimiter, createRateLimitResponse } from '@/lib/rate-limit';
import crypto from 'crypto';
import twilio from 'twilio';

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    if (!rateLimiter(`forgot-password:${ip}`)) {
      return createRateLimitResponse();
    }

    // Connect to database
    await connectDB();

    // Parse request body
    const { username } = await request.json();

    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400 }
      );
    }

    // Find user by username (case insensitive)
    const user = await User.findOne({ username: username.toLowerCase().trim() }).select('+phoneVerificationCode +phoneVerificationExpires');

    // Don't reveal if user exists (security)
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: 'If an account exists with this username and has a verified phone number, you will receive an OTP.',
        },
        { status: 404 }
      );
    }

    // Check if user has a phone number
    if (!user.phone) {
      return NextResponse.json(
        {
          success: false,
          error: 'This account does not have a registered phone number. Please contact support.',
        },
        { status: 400 }
      );
    }

    // Check if phone is verified (optional - you can remove this check if you want)
    if (!user.phoneVerified) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phone number is not verified for this account. Please contact support.',
        },
        { status: 400 }
      );
    }

    // Generate 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();

    // Set OTP expiration (10 minutes)
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    // Store OTP in user record
    user.phoneVerificationCode = otp;
    user.phoneVerificationExpires = otpExpires;
    await user.save({ validateBeforeSave: false });

    // Send OTP via Twilio
    const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    let smsSent = false;
    let twilioError = null;

    if (twilioAccountSid && twilioAuthToken && twilioPhoneNumber) {
      try {
        const client = twilio(twilioAccountSid, twilioAuthToken);
        
        await client.messages.create({
          body: `Your Splitzy password recovery OTP is: ${otp}. This code will expire in 10 minutes.`,
          from: twilioPhoneNumber,
          to: user.phone,
        });

        smsSent = true;
        console.log(`✅ Password recovery OTP sent successfully to ${user.phone}`);
      } catch (error: any) {
        twilioError = error;
        console.error('❌ Twilio SMS error:', error.message);
        
        if (process.env.NODE_ENV === 'development') {
          console.log('='.repeat(50));
          console.log('PASSWORD RECOVERY OTP (Twilio failed)');
          console.log('='.repeat(50));
          console.log(`Username: ${user.username}`);
          console.log(`Phone: ${user.phone}`);
          console.log(`OTP: ${otp}`);
          console.log(`Expires: ${otpExpires.toLocaleString()}`);
          console.log('='.repeat(50));
        }
      }
    }

    // If SMS sent successfully
    if (smsSent) {
      return NextResponse.json(
        {
          success: true,
          message: 'OTP sent successfully to your registered phone number',
          phone: user.phone.replace(/(\+\d{1,3})(\d{4})(\d{3})(\d{3})/, '$1****$2****'), // Mask phone number
          smsSent: true,
        },
        { status: 200 }
      );
    }

    // If Twilio failed in development, return OTP
    if (process.env.NODE_ENV === 'development' && twilioError) {
      return NextResponse.json(
        {
          success: false,
          message: 'Failed to send SMS. Check console for OTP.',
          error: twilioError.message,
          devOtp: otp,
          phone: user.phone,
        },
        { status: 500 }
      );
    }

    // Production: Return error
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to send OTP. Please try again later.',
      },
      { status: 500 }
    );
  } catch (error: any) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: 'An error occurred while processing your request' },
      { status: 500 }
    );
  }
}

