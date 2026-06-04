import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

export async function POST(request: NextRequest) {
  try {
    // Connect to database
    await connectDB();

    const { username } = await request.json();

    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400 }
      );
    }

    // Find user
    const user = await User.findOne({ username: username.toLowerCase().trim() })
      .select('+password');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // IMPORTANT: Passwords are hashed with bcrypt, so we CANNOT retrieve the original password
    // This is by design for security reasons
    
    // Check if user has a password (may not have one if using OAuth)
    if (!user.password) {
      return NextResponse.json(
        {
          success: false,
          error: 'This account does not have a password set. Please use your OAuth provider to sign in.',
        },
        { status: 400 }
      );
    }

    // Since password is hashed, we cannot show it
    // Return a message indicating password reset is needed
    return NextResponse.json(
      {
        success: false,
        message: 'Password cannot be displayed as it is securely hashed. Please reset your password using the form below.',
        passwordHash: '********', // Just to indicate there is a password
        needsReset: true,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Get password error:', error);
    return NextResponse.json(
      { error: 'An error occurred' },
      { status: 500 }
    );
  }
}

