import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import User from '@/models/User';
import Plan from '@/models/Plan';
import Group from '@/models/Group';
import {
  ensureGroupMembershipEntry,
  recalcPlanMemberCount,
  refreshGroupStatus,
  removeMembershipFromGroup,
  toObjectId,
} from '@/lib/admin/utils';

interface RouteParams {
  params: {
    id: string;
  };
}

function serializeMembership(membership: any) {
  return {
    id: String(membership._id),
    user: membership.user
      ? {
          id: String((membership.user as any)._id),
          name: (membership.user as any).name,
          email: (membership.user as any).email,
          username: (membership.user as any).username,
          phone: (membership.user as any).phone,
        }
      : null,
    plan: membership.plan
      ? {
          id: String((membership.plan as any)._id),
          service: (membership.plan as any).service,
          type: (membership.plan as any).type,
          groupPrice: (membership.plan as any).groupPrice,
          originalPrice: (membership.plan as any).originalPrice,
        }
      : null,
    group: membership.group
      ? {
          id: String((membership.group as any)._id),
          status: (membership.group as any).status,
          cycle: (membership.group as any).cycle,
        }
      : null,
    status: membership.status,
    notificationStatus: membership.notificationStatus,
    paymentStatus: membership.paymentStatus,
    paymentUrl: membership.paymentUrl,
    paymentAmount: membership.paymentAmount,
    paymentCurrency: membership.paymentCurrency,
    paymentOrderId: membership.paymentOrderId,
    paymentId: membership.paymentId,
    paymentSignature: membership.paymentSignature,
    paymentAttempts: membership.paymentAttempts,
    joinedAt: membership.joinedAt,
    paidAt: membership.paidAt,
    createdAt: membership.createdAt,
    updatedAt: membership.updatedAt,
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid membership id' }, { status: 400 });
    }

    await connectDB();

    const membership = await PlanMembership.findById(objectId)
      .populate('user')
      .populate('plan')
      .populate('group')
      .lean();

    if (!membership) {
      return NextResponse.json({ error: 'Membership not found' }, { status: 404 });
    }

    return NextResponse.json({ data: serializeMembership(membership) });
  } catch (error: any) {
    console.error('Fetch admin membership error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch membership', details: error.message },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid membership id' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const membership = await PlanMembership.findById(objectId);
    if (!membership) {
      return NextResponse.json({ error: 'Membership not found' }, { status: 404 });
    }

    const originalPlanId = membership.plan ? String(membership.plan) : null;
    const originalGroupId = membership.group ? String(membership.group) : null;

    if (body.userId) {
      const userObjectId = toObjectId(body.userId);
      if (!userObjectId) {
        return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
      }
      const user = await User.findById(userObjectId);
      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
      membership.user = user._id;
    }

    if (body.planId) {
      const planObjectId = toObjectId(body.planId);
      if (!planObjectId) {
        return NextResponse.json({ error: 'Invalid planId' }, { status: 400 });
      }
      const plan = await Plan.findById(planObjectId);
      if (!plan) {
        return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
      }

      const duplicate = await PlanMembership.findOne({
        _id: { $ne: membership._id },
        user: membership.user,
        plan: plan._id,
      }).lean();

      if (duplicate) {
        return NextResponse.json(
          { error: 'User already has a membership for the target plan' },
          { status: 409 },
        );
      }

      membership.plan = plan._id;
    }

    const allowedFields = [
      'status',
      'notificationStatus',
      'paymentStatus',
      'paymentUrl',
      'paymentAmount',
      'paymentCurrency',
      'paymentOrderId',
      'paymentId',
      'paymentSignature',
      'paymentAttempts',
    ] as const;

    for (const field of allowedFields) {
      if (field in body) {
        (membership as any)[field] = body[field];
      }
    }

    if (body.joinedAt) {
      membership.joinedAt = new Date(body.joinedAt);
    }

    if (body.paidAt !== undefined) {
      membership.paidAt = body.paidAt ? new Date(body.paidAt) : null;
    }

    if ('groupId' in body) {
      if (body.groupId === null) {
        membership.group = null;
      } else {
        const groupObjectId = toObjectId(body.groupId);
        if (!groupObjectId) {
          return NextResponse.json({ error: 'Invalid groupId' }, { status: 400 });
        }

        const group = await Group.findById(groupObjectId);
        if (!group) {
          return NextResponse.json({ error: 'Group not found' }, { status: 404 });
        }

        if (String(group.plan) !== String(membership.plan)) {
          return NextResponse.json(
            { error: 'Group plan does not match membership plan' },
            { status: 400 },
          );
        }

        membership.group = groupObjectId;
      }
    }

    await membership.save();

    if (originalGroupId && originalGroupId !== String(membership.group ?? '')) {
      await removeMembershipFromGroup(membership._id as mongoose.Types.ObjectId);
    }

    if (membership.group) {
      await ensureGroupMembershipEntry(membership.group as mongoose.Types.ObjectId, membership._id);
    }

    const recalculationTargets = new Set<string>();
    if (originalPlanId) recalculationTargets.add(originalPlanId);
    if (membership.plan) recalculationTargets.add(String(membership.plan));

    for (const planId of recalculationTargets) {
      await recalcPlanMemberCount(planId);
    }

    const groupsToRefresh = new Set<string>();
    if (originalGroupId) groupsToRefresh.add(originalGroupId);
    if (membership.group) groupsToRefresh.add(String(membership.group));

    for (const groupId of groupsToRefresh) {
      const objectId = toObjectId(groupId);
      if (objectId) {
        await refreshGroupStatus(objectId);
      }
    }

    const populated = await PlanMembership.findById(membership._id)
      .populate('user')
      .populate('plan')
      .populate('group')
      .lean();

    return NextResponse.json({
      message: 'Membership updated successfully',
      data: serializeMembership(populated),
    });
  } catch (error: any) {
    console.error('Update admin membership error:', error);

    if (error?.code === 11000) {
      return NextResponse.json(
        { error: 'Duplicate membership for user and plan' },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: 'Failed to update membership', details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid membership id' }, { status: 400 });
    }

    await connectDB();

    const membership = await PlanMembership.findById(objectId).lean();
    if (!membership) {
      return NextResponse.json({ error: 'Membership not found' }, { status: 404 });
    }

    const groupId = membership.group ? toObjectId(String(membership.group)) : null;

    if (membership.group) {
      await removeMembershipFromGroup(objectId);
    }

    await PlanMembership.findByIdAndDelete(objectId);

    await recalcPlanMemberCount(membership.plan);

    if (groupId) {
      await refreshGroupStatus(groupId);
    }

    return NextResponse.json({ message: 'Membership deleted successfully' });
  } catch (error: any) {
    console.error('Delete admin membership error:', error);
    return NextResponse.json(
      { error: 'Failed to delete membership', details: error.message },
      { status: 500 },
    );
  }
}


