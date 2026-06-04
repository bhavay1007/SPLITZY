import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import Plan from '@/models/Plan';
import User from '@/models/User';
import Group from '@/models/Group';
import {
  ensureGroupMembershipEntry,
  recalcPlanMemberCount,
  refreshGroupStatus,
  removeMembershipFromGroup,
  toObjectId,
} from '@/lib/admin/utils';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim();
    const notificationStatus = searchParams.get('notificationStatus')?.trim();
    const paymentStatus = searchParams.get('paymentStatus')?.trim();
    const userId = searchParams.get('userId')?.trim();
    const planId = searchParams.get('planId')?.trim();
    const groupId = searchParams.get('groupId')?.trim();
    const search = searchParams.get('search')?.trim();
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
    const limitParam = Number.parseInt(searchParams.get('limit') ?? '20', 10) || 20;
    const limit = Math.min(100, Math.max(1, limitParam));
    const skip = (page - 1) * limit;

    const sortParam = searchParams.get('sort') ?? '-createdAt';
    const sort: Record<string, 1 | -1> = {};
    for (const field of sortParam.split(',').map((f) => f.trim()).filter(Boolean)) {
      if (field.startsWith('-')) {
        sort[field.substring(1)] = -1;
      } else if (field.startsWith('+')) {
        sort[field.substring(1)] = 1;
      } else {
        sort[field] = 1;
      }
    }
    if (Object.keys(sort).length === 0) {
      sort.createdAt = -1;
    }

    await connectDB();

    const query: Record<string, unknown> = {};

    if (status) query.status = status;
    if (notificationStatus) query.notificationStatus = notificationStatus;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
      }
      query.user = new mongoose.Types.ObjectId(userId);
    }

    if (planId) {
      if (!mongoose.Types.ObjectId.isValid(planId)) {
        return NextResponse.json({ error: 'Invalid planId' }, { status: 400 });
      }
      query.plan = new mongoose.Types.ObjectId(planId);
    }

    if (groupId) {
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return NextResponse.json({ error: 'Invalid groupId' }, { status: 400 });
      }
      query.group = new mongoose.Types.ObjectId(groupId);
    }

    if (search) {
      const regex = new RegExp(escapeRegExp(search), 'i');
      query.$or = [
        { paymentOrderId: regex },
        { paymentId: regex },
        { paymentSignature: regex },
      ];

      if (mongoose.Types.ObjectId.isValid(search)) {
        (query.$or as unknown[]).push({ _id: new mongoose.Types.ObjectId(search) });
      }
    }

    const [memberships, total] = await Promise.all([
      PlanMembership.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('user')
        .populate('plan')
        .populate('group')
        .lean(),
      PlanMembership.countDocuments(query),
    ]);

    const data = memberships.map((membership) => ({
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
    }));

    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('Fetch admin memberships error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch memberships', details: error.message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      userId,
      planId,
      groupId,
      status,
      notificationStatus,
      paymentStatus,
      paymentUrl,
      paymentAmount,
      paymentCurrency,
      paymentOrderId,
      paymentId,
      paymentSignature,
      joinedAt,
      paidAt,
      paymentAttempts,
    } = body;

    const userObjectId = toObjectId(userId);
    const planObjectId = toObjectId(planId);
    if (!userObjectId || !planObjectId) {
      return NextResponse.json({ error: 'Valid userId and planId are required' }, { status: 400 });
    }

    const groupObjectId = groupId ? toObjectId(groupId) : null;

    await connectDB();

    const [user, plan] = await Promise.all([
      User.findById(userObjectId),
      Plan.findById(planObjectId),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    if (groupObjectId) {
      const group = await Group.findById(groupObjectId);
      if (!group) {
        return NextResponse.json({ error: 'Group not found' }, { status: 404 });
      }
      if (String(group.plan) !== String(plan._id)) {
        return NextResponse.json(
          { error: 'Group plan does not match membership plan' },
          { status: 400 },
        );
      }
    }

    const membership = new PlanMembership({
      user: user._id,
      plan: plan._id,
      group: groupObjectId ?? null,
      status: status ?? 'pending',
      notificationStatus: notificationStatus ?? 'pending',
      paymentStatus: paymentStatus ?? 'pending',
      paymentUrl: paymentUrl ?? null,
      paymentAmount: paymentAmount ?? null,
      paymentCurrency: paymentCurrency ?? 'INR',
      paymentOrderId: paymentOrderId ?? null,
      paymentId: paymentId ?? null,
      paymentSignature: paymentSignature ?? null,
      paymentAttempts: paymentAttempts ?? 0,
      joinedAt: joinedAt ? new Date(joinedAt) : new Date(),
      paidAt: paidAt ? new Date(paidAt) : null,
    });

    try {
      await membership.save();
    } catch (error: any) {
      if (error?.code === 11000) {
        return NextResponse.json(
          { error: 'User already has a membership for this plan' },
          { status: 409 },
        );
      }
      throw error;
    }

    if (groupObjectId) {
      await ensureGroupMembershipEntry(groupObjectId, membership._id);
    }

    await recalcPlanMemberCount(plan._id);

    if (groupObjectId) {
      await refreshGroupStatus(groupObjectId);
    }

    const populated = await PlanMembership.findById(membership._id)
      .populate('user')
      .populate('plan')
      .populate('group')
      .lean();

    return NextResponse.json(
      {
        message: 'Membership created successfully',
        data: {
          id: String(populated?._id),
          user: populated?.user
            ? {
                id: String((populated.user as any)._id),
                name: (populated.user as any).name,
                email: (populated.user as any).email,
                username: (populated.user as any).username,
              }
            : null,
          plan: populated?.plan
            ? {
                id: String((populated.plan as any)._id),
                service: (populated.plan as any).service,
                type: (populated.plan as any).type,
                groupPrice: (populated.plan as any).groupPrice,
              }
            : null,
          group: populated?.group
            ? {
                id: String((populated.group as any)._id),
                status: (populated.group as any).status,
                cycle: (populated.group as any).cycle,
              }
            : null,
          status: populated?.status,
          notificationStatus: populated?.notificationStatus,
          paymentStatus: populated?.paymentStatus,
          paymentUrl: populated?.paymentUrl,
          paymentAmount: populated?.paymentAmount,
          paymentCurrency: populated?.paymentCurrency,
          paymentOrderId: populated?.paymentOrderId,
          paymentId: populated?.paymentId,
          paymentSignature: populated?.paymentSignature,
          paymentAttempts: populated?.paymentAttempts,
          joinedAt: populated?.joinedAt,
          paidAt: populated?.paidAt,
          createdAt: populated?.createdAt,
          updatedAt: populated?.updatedAt,
        },
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error('Create admin membership error:', error);
    return NextResponse.json(
      { error: 'Failed to create membership', details: error.message },
      { status: 500 },
    );
  }
}


