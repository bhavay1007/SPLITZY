import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
  try {
    const { identifier } = await request.json()

    if (!identifier) {
      return NextResponse.json(
        { error: 'Identifier is required' },
        { status: 400 }
      )
    }

    // Connect to database
    await connectDB()

    // Check if identifier is email or username
    const isEmail = identifier.includes('@')
    
    // Find user
    const user = isEmail
      ? await User.findOne({ email: identifier.toLowerCase() })
      : await User.findOne({ username: identifier.toLowerCase() })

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

    // Generate 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString()
    
    // Set OTP expiration (10 minutes)
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000)

    // Store OTP in user record (add these fields to User model if not already present)
    user.phoneVerificationCode = otp
    user.phoneVerificationExpires = otpExpires
    await user.save()

    // In production, send OTP via email or SMS
    // For development, we'll log it to console
    console.log('='.repeat(50))
    console.log('ADMIN OTP')
    console.log('='.repeat(50))
    console.log(`User: ${user.username} (${user.email})`)
    console.log(`OTP: ${otp}`)
    console.log(`Expires: ${otpExpires.toLocaleString()}`)
    console.log('='.repeat(50))

    return NextResponse.json(
      {
        success: true,
        message: 'OTP sent successfully',
        // In development, include the code in response
        // Remove this in production!
        devCode: process.env.NODE_ENV === 'development' ? otp : undefined,
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error('Send OTP error:', error)
    return NextResponse.json(
      { error: 'An error occurred while sending OTP' },
      { status: 500 }
    )
  }
}

