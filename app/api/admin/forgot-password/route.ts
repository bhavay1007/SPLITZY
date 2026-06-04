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
      // Don't reveal if user exists for security
      return NextResponse.json(
        {
          success: true,
          message: 'If this is a valid admin account, reset instructions have been sent.'
        },
        { status: 200 }
      )
    }

    // Check if user is admin
    if (user.role !== 'admin') {
      // Don't reveal if user is admin or not for security
      return NextResponse.json(
        {
          success: true,
          message: 'If this is a valid admin account, reset instructions have been sent.'
        },
        { status: 200 }
      )
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex')
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    // Update user with reset token
    user.resetPasswordToken = resetToken
    user.resetPasswordExpires = resetTokenExpiry
    await user.save()

    // In production, send password reset email
    // For development, we'll log the reset link
    console.log('='.repeat(50))
    console.log('ADMIN PASSWORD RESET')
    console.log('='.repeat(50))
    console.log(`User: ${user.username} (${user.email})`)
    console.log(`Reset Link: /admin/reset-password?token=${resetToken}`)
    console.log(`Expires: ${resetTokenExpiry.toLocaleString()}`)
    console.log('='.repeat(50))

    return NextResponse.json(
      {
        success: true,
        message: 'If this is a valid admin account, reset instructions have been sent to your registered email.',
        // In development, include the reset link
        devResetLink: process.env.NODE_ENV === 'development' ? `/admin/reset-password?token=${resetToken}` : undefined,
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error('Forgot password error:', error)
    return NextResponse.json(
      { error: 'An error occurred while processing your request' },
      { status: 500 }
    )
  }
}

