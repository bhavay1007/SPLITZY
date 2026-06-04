import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'

export async function POST(request: NextRequest) {
  try {
    const { identifier } = await request.json()

    if (!identifier) {
      return NextResponse.json(
        { error: 'Identifier is required' },
        { status: 400 }
      )
    }

    // Hardcoded founder credentials check
    const founderUsername = "dummy"
    const founderEmail = "founder@splitzy.com"
    
    // Check if this is the hardcoded founder
    if (identifier.toLowerCase() === founderUsername || identifier.toLowerCase() === founderEmail) {
      return NextResponse.json(
        {
          isAdmin: true,
          userId: "founder-001",
          username: founderUsername,
          email: founderEmail,
        },
        { status: 200 }
      )
    }

    // Connect to database for other users
    await connectDB()

    // Check if identifier is email or username
    const isEmail = identifier.includes('@')
    
    // Find user
    const user = isEmail
      ? await User.findOne({ email: identifier.toLowerCase() })
      : await User.findOne({ username: identifier.toLowerCase() })

    if (!user) {
      return NextResponse.json(
        { isAdmin: false, error: 'User not found' },
        { status: 404 }
      )
    }

    // Check if user is admin
    if (user.role !== 'admin') {
      return NextResponse.json(
        { isAdmin: false, error: 'Access denied' },
        { status: 403 }
      )
    }

    return NextResponse.json(
      {
        isAdmin: true,
        userId: user._id.toString(),
        username: user.username,
        email: user.email,
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error('Admin check error:', error)
    return NextResponse.json(
      { error: 'An error occurred while checking admin status' },
      { status: 500 }
    )
  }
}

