import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

export async function POST(request: NextRequest) {
  try {
    const { username } = await request.json();

    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400 }
      );
    }

    // Connect to database
    await connectDB();

    // Check if username exists
    const existingUser = await User.findOne({ username: username.toLowerCase() });

    return NextResponse.json({
      exists: !!existingUser,
      message: existingUser 
        ? 'This username is already taken' 
        : 'Username is available',
    });
  } catch (error) {
    console.error('Check username error:', error);
    return NextResponse.json(
      { error: 'Failed to check username', exists: false },
      { status: 500 }
    );
  }
}

