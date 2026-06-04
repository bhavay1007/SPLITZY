import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'

export async function POST(request: NextRequest) {
  try {
    const { identifier, otp } = await request.json()

    if (!identifier || !otp) {
      return NextResponse.json(
        { error: 'Identifier and OTP are required' },
        { status: 400 }
      )
    }

    // Connect to database
    await connectDB()

    // Check if identifier is email or username
    const isEmail = identifier.includes('@')
    
    // Find user with OTP fields
    const user = isEmail
      ? await User.findOne({ email: identifier.toLowerCase() }).select('+phoneVerificationCode +phoneVerificationExpires')
      : await User.findOne({ username: identifier.toLowerCase() }).select('+phoneVerificationCode +phoneVerificationExpires')

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Check if user is admin
    if (user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Access denied. Admin only.' },
        { status: 403 }
      )
    }

    // Check if OTP exists
    if (!user.phoneVerificationCode || !user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'No OTP found. Please request a new OTP.' },
        { status: 400 }
      )
    }

    // Check if OTP is expired
    if (new Date() > user.phoneVerificationExpires) {
      return NextResponse.json(
        { error: 'OTP has expired. Please request a new OTP.' },
        { status: 400 }
      )
    }

    // Verify OTP
    if (user.phoneVerificationCode !== otp.trim()) {
      return NextResponse.json(
        { error: 'Invalid OTP' },
        { status: 400 }
      )
    }

    // Clear OTP fields
    user.phoneVerificationCode = undefined
    user.phoneVerificationExpires = undefined
    await user.save()

    return NextResponse.json(
      {
        success: true,
        message: 'OTP verified successfully',
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error('Verify OTP error:', error)
    return NextResponse.json(
      { error: 'An error occurred while verifying OTP' },
      { status: 500 }
    )
  }
}

