import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import PlanMembership from '@/models/PlanMembership';
import {
  banUserAndRemoveFromGroups,
  getMembershipStatsForUsers,
  recalcPlanMemberCount,
  refreshGroupStatus,
  removeMembershipFromGroup,
  sanitizeUser,
  toObjectId,
} from '@/lib/admin/utils';

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(objectId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const memberships = await PlanMembership.find({ user: objectId })
      .populate('plan')
      .populate('group')
      .lean();

    const statsMap = await getMembershipStatsForUsers([objectId]);
    const stats = statsMap.get(String(objectId)) ?? {
      groupsJoined: 0,
      totalSaved: 0,
      totalSpent: 0,
    };

    const membershipDetails = memberships.map((membership) => ({
      id: String(membership._id),
      status: membership.status,
      notificationStatus: membership.notificationStatus,
      paymentStatus: membership.paymentStatus,
      paymentAttempts: membership.paymentAttempts,
      paymentUrl: membership.paymentUrl,
      paymentAmount: membership.paymentAmount,
      paymentCurrency: membership.paymentCurrency,
      paymentOrderId: membership.paymentOrderId,
      paymentId: membership.paymentId,
      paymentSignature: membership.paymentSignature,
      joinedAt: membership.joinedAt,
      paidAt: membership.paidAt,
      createdAt: membership.createdAt,
      updatedAt: membership.updatedAt,
      plan: membership.plan
        ? {
            id: String((membership.plan as any)._id),
            service: (membership.plan as any).service,
            type: (membership.plan as any).type,
            groupPrice: (membership.plan as any).groupPrice,
            originalPrice: (membership.plan as any).originalPrice,
            maxMembers: (membership.plan as any).maxMembers,
          }
        : null,
      group: membership.group
        ? {
            id: String((membership.group as any)._id),
            status: (membership.group as any).status,
            cycle: (membership.group as any).cycle,
            planSnapshot: (membership.group as any).planSnapshot,
          }
        : null,
    }));

    return NextResponse.json({
      data: {
        ...sanitizeUser(user),
        metrics: {
          groupsJoined: stats.groupsJoined,
          totalSaved: Number(stats.totalSaved.toFixed(2)),
          totalSpent: Number(stats.totalSpent.toFixed(2)),
        },
        memberships: membershipDetails,
      },
    });
  } catch (error: any) {
    console.error('Fetch admin user error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user', details: error.message },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const user = await User.findById(objectId).select('+password');
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const allowedFields = [
      'name',
      'username',
      'email',
      'role',
      'phone',
      'phoneVerified',
      'bio',
      'isVerified',
    ] as const;

    for (const field of allowedFields) {
      if (field in body) {
        (user as any)[field] = body[field];
      }
    }

    if ('banned' in body) {
      user.banned = Boolean(body.banned);
      if (user.banned) {
        user.banReason = body.banReason ?? user.banReason ?? 'Banned by admin';
        user.bannedAt = new Date();

        const bannedGroups = await banUserAndRemoveFromGroups(objectId);

        if (!Array.isArray(user.banHistory)) {
          user.banHistory = [];
        }

        user.banHistory.push({
          reason: user.banReason ?? 'Banned by admin',
          groups: bannedGroups.map((group) => ({
            id: group.id,
            name: group.name,
          })),
          createdAt: new Date(),
          read: false,
        });
      } else {
        user.banReason = null;
        user.bannedAt = null;
        if (Array.isArray(user.banHistory) && user.banHistory.length > 0) {
          user.banHistory[user.banHistory.length - 1].read = true;
        }
      }
    } else if ('banReason' in body && user.banned) {
      user.banReason = body.banReason;
      if (Array.isArray(user.banHistory) && user.banHistory.length > 0) {
        user.banHistory[user.banHistory.length - 1].reason = body.banReason;
      }
    }

    if (body.password) {
      user.password = body.password;
    }

    await user.save();

    return NextResponse.json({
      message: 'User updated successfully',
      data: sanitizeUser(user.toObject()),
    });
  } catch (error: any) {
    console.error('Update admin user error:', error);

    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern ?? {})[0] ?? 'field';
      return NextResponse.json(
        { error: `Duplicate value for ${field}. Please use a unique ${field}.` },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: 'Failed to update user', details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(objectId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const memberships = await PlanMembership.find({ user: objectId }).lean();
    const planIds = new Set<string>();
    const groupIds = new Set<string>();

    for (const membership of memberships) {
      planIds.add(String(membership.plan));
      if (membership.group) {
        groupIds.add(String(membership.group));
      }
      await removeMembershipFromGroup(membership._id as mongoose.Types.ObjectId);
    }

    await PlanMembership.deleteMany({ user: objectId });
    await User.findByIdAndDelete(objectId);

    await Promise.all([...planIds].map((planId) => recalcPlanMemberCount(planId)));
    await Promise.all(
      [...groupIds]
        .map((groupId) => toObjectId(groupId))
        .filter((groupId): groupId is mongoose.Types.ObjectId => Boolean(groupId))
        .map((groupId) => refreshGroupStatus(groupId)),
    );

    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (error: any) {
    console.error('Delete admin user error:', error);
    return NextResponse.json(
      { error: 'Failed to delete user', details: error.message },
      { status: 500 },
    );
  }
}


