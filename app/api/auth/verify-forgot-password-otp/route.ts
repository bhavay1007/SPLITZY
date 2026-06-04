import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    // Connect to database
    await connectDB();

    // Parse request body
    const { username, otp } = await request.json();

    if (!username || !otp) {
      return NextResponse.json(
        { error: 'Username and OTP are required' },
        { status: 400 }
      );
    }

    // Find user by username with OTP fields
    const user = await User.findOne({ username: username.toLowerCase().trim() })
      .select('+password +phoneVerificationCode +phoneVerificationExpires');

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid username or OTP' },
        { status: 401 }
      );
    }

    // Check if OTP exists
    if (!user.phoneVerificationCode || !user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'No OTP found. Please request a new OTP.' },
        { status: 400 }
      );
    }

    // Check if OTP is expired
    if (new Date() > user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'OTP has expired. Please request a new OTP.' },
        { status: 400 }
      );
    }

    // Verify OTP
    if (user.phoneVerificationCode !== otp.trim()) {
      return NextResponse.json(
        { error: 'Invalid OTP' },
        { status: 401 }
      );
    }

    // OTP verified - generate password reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Set reset token and expiry (1 hour)
    user.resetPasswordToken = resetTokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour
    
    // Clear OTP fields
    user.phoneVerificationCode = undefined;
    user.phoneVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    // Return success with reset token
    return NextResponse.json(
      {
        success: true,
        message: 'OTP verified successfully',
        resetToken: resetToken, // Return the plain token (not hashed) for URL
        username: user.username,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Verify OTP error:', error);
    return NextResponse.json(
      { error: 'An error occurred while verifying OTP' },
      { status: 500 }
    );
  }
}

