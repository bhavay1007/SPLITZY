import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import User from '@/models/User';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Get user from database
    const user = await User.findOne({ email: session.user.email });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Find all memberships for this user
    const memberships = await PlanMembership.find({
      user: user._id,
    }).populate('plan', 'service type');

    // Extract plan IDs from memberships
    const planIds = memberships.map((membership) => membership.plan._id.toString());

    return NextResponse.json(
      {
        success: true,
        planIds: planIds,
        memberships: memberships.map((m) => ({
          planId: m.plan._id.toString(),
          status: m.status,
          joinedAt: m.joinedAt,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get memberships error:', error);
    return NextResponse.json(
      { error: 'An error occurred while fetching memberships' },
      { status: 500 }
    );
  }
}

