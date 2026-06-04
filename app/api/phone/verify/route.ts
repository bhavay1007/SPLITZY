import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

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
    const { code } = await request.json();

    if (!code) {
      return NextResponse.json(
        { error: 'Verification code is required' },
        { status: 400 }
      );
    }

    // Find user with verification code
    const user = await User.findById(session.user.id).select('+phoneVerificationCode +phoneVerificationExpires');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Check if verification code exists
    if (!user.phoneVerificationCode || !user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'No verification code found. Please request a new code.' },
        { status: 400 }
      );
    }

    // Check if code is expired
    if (new Date() > user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'Verification code has expired. Please request a new code.' },
        { status: 400 }
      );
    }

    // Verify code
    if (user.phoneVerificationCode !== code.trim()) {
      return NextResponse.json(
        { error: 'Invalid verification code' },
        { status: 400 }
      );
    }

    // Mark phone as verified
    user.phoneVerified = true;
    user.phoneVerificationCode = undefined;
    user.phoneVerificationExpires = undefined;
    await user.save();

    return NextResponse.json(
      {
        success: true,
        message: 'Phone number verified successfully',
        phoneVerified: true,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Verify phone error:', error);
    return NextResponse.json(
      { error: 'An error occurred while verifying phone number' },
      { status: 500 }
    );
  }
}

