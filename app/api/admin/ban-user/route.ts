import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { banUserAndRemoveFromGroups } from '@/lib/admin/utils'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    // Check if user is admin
    if (!session || session.user?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      )
    }

    const { userId, banReason, action } = await request.json()

    if (!userId || !action) {
      return NextResponse.json(
        { error: 'User ID and action are required' },
        { status: 400 }
      )
    }

    await connectDB()

    const user = await User.findById(userId)

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    if (action === 'ban') {
      user.banned = true
      user.banReason = banReason || 'Violation of terms of service'
      user.bannedAt = new Date()

      const bannedGroups = await banUserAndRemoveFromGroups(user._id)

      if (!Array.isArray(user.banHistory)) {
        user.banHistory = []
      }

      user.banHistory.push({
        reason: user.banReason ?? 'Banned by admin',
        groups: bannedGroups.map((group) => ({
          id: group.id,
          name: group.name,
        })),
        createdAt: new Date(),
        read: false,
      })

      await user.save()

      return NextResponse.json(
        { message: 'User banned successfully', user },
        { status: 200 }
      )
    } else if (action === 'unban') {
      user.banned = false
      user.banReason = null
      user.bannedAt = null
      if (Array.isArray(user.banHistory) && user.banHistory.length > 0) {
        user.banHistory[user.banHistory.length - 1].read = true
      }
      await user.save()

      return NextResponse.json(
        { message: 'User unbanned successfully', user },
        { status: 200 }
      )
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "ban" or "unban"' },
        { status: 400 }
      )
    }
  } catch (error: any) {
    console.error('Ban user error:', error)
    return NextResponse.json(
      { error: 'An error occurred while processing the request' },
      { status: 500 }
    )
  }
}

