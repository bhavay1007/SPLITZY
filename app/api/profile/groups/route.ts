import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';

import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';
import User from '@/models/User';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const userId = new mongoose.Types.ObjectId(user._id.toString());

    // Fetch all memberships for the user
    const memberships = await PlanMembership.find({ user: userId })
      .populate('plan')
      .populate('group')
      .sort({ createdAt: -1 });

    const membershipData = memberships.map((membership) => {
      const plan = membership.plan as any;
      return {
        id: membership._id.toString(),
        planId: plan?._id?.toString() || null,
        service: plan?.service || 'Unknown Service',
        type: plan?.type || '',
        originalPrice: plan?.originalPrice ?? null,
        groupPrice: plan?.groupPrice ?? null,
        maxMembers: plan?.maxMembers ?? null,
        status: membership.status,
        notificationStatus: membership.notificationStatus,
        joinedAt: membership.joinedAt,
        notifiedAt: membership.notifiedAt,
        paymentUrl: membership.paymentUrl,
        groupId: membership.group ? membership.group.toString() : null,
      };
    });

    // Fetch groups where the user participates
    const groups = await Group.find({ 'members.user': userId })
      .sort({ createdAt: -1 })
      .lean();

    const groupData = groups.map((group) => {
      const snapshot = group.planSnapshot || {
        service: 'Unknown Service',
        type: '',
        originalPrice: 0,
        groupPrice: 0,
        maxMembers: group.members?.length ?? 0,
        logo: '',
      };

      return {
        id: group._id.toString(),
        planId: group.plan ? group.plan.toString() : null,
        planSnapshot: snapshot,
        status: group.status,
        cycle: group.cycle,
        members: (group.members || []).map((member) => ({
          userId: member.user ? member.user.toString() : '',
          name: member.name,
          email: member.email,
          membershipId: member.membership ? member.membership.toString() : '',
          status: member.status,
          notificationStatus: member.notificationStatus,
           paymentStatus: member.paymentStatus,
          joinedAt: member.joinedAt,
          notifiedAt: member.notifiedAt,
          paymentUrl: member.paymentUrl,
           paidAt: member.paidAt,
        })),
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      };
    });

    return NextResponse.json(
      {
        success: true,
        memberships: membershipData,
        groups: groupData,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get profile groups error:', error);
    return NextResponse.json(
      { error: 'An error occurred while fetching profile groups' },
      { status: 500 }
    );
  }
}


