import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Group from '@/models/Group';
import PlanMembership from '@/models/PlanMembership';
import Plan from '@/models/Plan';
import { ensureGroupMembershipEntry, recalcPlanMemberCount, refreshGroupStatus, toObjectId } from '@/lib/admin/utils';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const status = searchParams.get('status')?.trim();
    const planId = searchParams.get('planId')?.trim();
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

    if (status) {
      query.status = status;
    }

    if (planId) {
      if (!mongoose.Types.ObjectId.isValid(planId)) {
        return NextResponse.json({ error: 'Invalid planId' }, { status: 400 });
      }
      query.plan = new mongoose.Types.ObjectId(planId);
    }

    if (search) {
      const regex = new RegExp(escapeRegExp(search), 'i');
      query.$or = [
        { 'planSnapshot.service': regex },
        { 'planSnapshot.type': regex },
      ];
      if (mongoose.Types.ObjectId.isValid(search)) {
        (query.$or as unknown[]).push({ _id: new mongoose.Types.ObjectId(search) });
      }
    }

    const [groups, total] = await Promise.all([
      Group.find(query).sort(sort).skip(skip).limit(limit).populate('plan').lean(),
      Group.countDocuments(query),
    ]);

    const data = groups.map((group) => {
      const maxMembers = group.planSnapshot?.maxMembers ?? (group.plan as any)?.maxMembers ?? 0;
      const currentMembers = group.members?.length ?? 0;
      const paidMembers = group.members?.filter((member) => member.paymentStatus === 'paid').length ?? 0;
      const revenuePerMember = group.planSnapshot?.groupPrice ?? (group.plan as any)?.groupPrice ?? 0;
      const revenue = paidMembers * revenuePerMember;
      const progress = maxMembers > 0 ? Math.round((currentMembers / maxMembers) * 100) : 0;

      return {
        id: String(group._id),
        plan: group.plan
          ? {
              id: String((group.plan as any)._id),
              service: (group.plan as any).service,
              type: (group.plan as any).type,
            }
          : null,
        status: group.status,
        cycle: group.cycle,
        membersCount: currentMembers,
        maxMembers,
        paidMembers,
        progress,
        revenue: Number(revenue.toFixed(2)),
        planSnapshot: group.planSnapshot,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      };
    });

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
    console.error('Fetch admin groups error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch groups', details: error.message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { planId, status, cycle, members } = body;

    const planObjectId = toObjectId(planId);
    if (!planObjectId) {
      return NextResponse.json({ error: 'Valid planId is required' }, { status: 400 });
    }

    await connectDB();

    const plan = await Plan.findById(planObjectId);
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    const group = await Group.create({
      plan: plan._id,
      planSnapshot: {
        service: plan.service,
        type: plan.type,
        originalPrice: plan.originalPrice,
        groupPrice: plan.groupPrice,
        maxMembers: plan.maxMembers,
        logo: plan.logo,
      },
      status: status ?? 'pending_payment',
      cycle: cycle ?? 1,
      members: [],
    });

    const membersInput: Array<any> = Array.isArray(members) ? members : [];
    const planIdsToRecalc = new Set<string>();

    for (const memberInput of membersInput) {
      const membershipId = toObjectId(memberInput.membershipId);
      if (!membershipId) {
        await group.deleteOne();
        return NextResponse.json({ error: 'Invalid membershipId in members array' }, { status: 400 });
      }

      const membership = await PlanMembership.findById(membershipId);
      if (!membership) {
        await group.deleteOne();
        return NextResponse.json({ error: `Membership ${memberInput.membershipId} not found` }, { status: 404 });
      }

      if (String(membership.plan) !== String(plan._id)) {
        await group.deleteOne();
        return NextResponse.json(
          { error: 'Membership plan does not match group plan', membershipId: memberInput.membershipId },
          { status: 400 },
        );
      }

      if (memberInput.status) membership.status = memberInput.status;
      if (memberInput.notificationStatus) membership.notificationStatus = memberInput.notificationStatus;
      if (memberInput.paymentStatus) membership.paymentStatus = memberInput.paymentStatus;
      if (memberInput.paymentUrl !== undefined) membership.paymentUrl = memberInput.paymentUrl;
      if (memberInput.paymentAmount !== undefined) membership.paymentAmount = memberInput.paymentAmount;
      if (memberInput.paymentCurrency) membership.paymentCurrency = memberInput.paymentCurrency;
      if (memberInput.paymentOrderId !== undefined) membership.paymentOrderId = memberInput.paymentOrderId;
      if (memberInput.paymentId !== undefined) membership.paymentId = memberInput.paymentId;
      if (memberInput.paymentSignature !== undefined) membership.paymentSignature = memberInput.paymentSignature;
      if (memberInput.paidAt) membership.paidAt = new Date(memberInput.paidAt);
      if (memberInput.joinedAt) membership.joinedAt = new Date(memberInput.joinedAt);

      membership.group = group._id;
      await membership.save();
      planIdsToRecalc.add(String(membership.plan));

      await ensureGroupMembershipEntry(group._id, membership._id);
    }

    for (const planToRecalc of planIdsToRecalc) {
      await recalcPlanMemberCount(planToRecalc);
    }

    const populated = await Group.findById(group._id).populate('plan').lean();

    await refreshGroupStatus(group._id);
    const maxMembers = populated?.planSnapshot?.maxMembers ?? plan.maxMembers;
    const currentMembers = populated?.members?.length ?? 0;
    const paidMembers = populated?.members?.filter((member) => member.paymentStatus === 'paid').length ?? 0;
    const revenue = paidMembers * (populated?.planSnapshot?.groupPrice ?? plan.groupPrice);
    const progress = maxMembers > 0 ? Math.round((currentMembers / maxMembers) * 100) : 0;

    return NextResponse.json(
      {
        message: 'Group created successfully',
        data: {
          id: String(group._id),
          plan: {
            id: String(plan._id),
            service: plan.service,
            type: plan.type,
          },
          status: group.status,
          cycle: group.cycle,
          membersCount: currentMembers,
          maxMembers,
          paidMembers,
          progress,
          revenue: Number(revenue.toFixed(2)),
          planSnapshot: group.planSnapshot,
          createdAt: group.createdAt,
          updatedAt: group.updatedAt,
        },
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error('Create admin group error:', error);
    return NextResponse.json(
      { error: 'Failed to create group', details: error.message },
      { status: 500 },
    );
  }
}


