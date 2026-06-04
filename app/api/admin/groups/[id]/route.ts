import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Group from '@/models/Group';
import PlanMembership from '@/models/PlanMembership';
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

function formatGroupResponse(group: any, memberships: any[]) {
  const maxMembers = group.planSnapshot?.maxMembers ?? (group.plan as any)?.maxMembers ?? 0;
  const revenuePerMember = group.planSnapshot?.groupPrice ?? (group.plan as any)?.groupPrice ?? 0;
  const paidMembers = memberships.filter((membership) => membership.paymentStatus === 'paid').length;
  const revenue = paidMembers * revenuePerMember;
  const progress = maxMembers > 0 ? Math.round(((memberships.length ?? 0) / maxMembers) * 100) : 0;

  const members = memberships.map((membership) => ({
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
    user: membership.user
      ? {
          id: String((membership.user as any)._id),
          name: (membership.user as any).name,
          email: (membership.user as any).email,
          username: (membership.user as any).username,
          phone: (membership.user as any).phone,
        }
      : null,
  }));

  return {
    id: String(group._id),
    plan: group.plan
      ? {
          id: String((group.plan as any)._id),
          service: (group.plan as any).service,
          type: (group.plan as any).type,
          groupPrice: (group.plan as any).groupPrice,
          originalPrice: (group.plan as any).originalPrice,
          maxMembers: (group.plan as any).maxMembers,
        }
      : null,
    status: group.status,
    cycle: group.cycle,
    progress,
    revenue: Number(revenue.toFixed(2)),
    membersCount: memberships.length,
    maxMembers,
    planSnapshot: group.planSnapshot,
    members,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid group id' }, { status: 400 });
    }

    await connectDB();

    const group = await Group.findById(objectId).populate('plan').lean();
    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    const memberships = await PlanMembership.find({ group: objectId })
      .populate('user')
      .lean();

    return NextResponse.json({ data: formatGroupResponse(group, memberships) });
  } catch (error: any) {
    console.error('Fetch admin group error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group', details: error.message },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid group id' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const group = await Group.findById(objectId);
    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    if (body.status) {
      group.status = body.status;
    }
    if (body.cycle !== undefined) {
      group.cycle = Number(body.cycle);
    }

    const membersInput: Array<any> = Array.isArray(body.members) ? body.members : [];
    const planIdsToRecalc = new Set<string>();

    if (membersInput.length > 0) {
      const currentMemberships = await PlanMembership.find({ group: objectId }).lean();
      const incomingIds = new Set<string>();
      const incomingMap = new Map<string, any>();

      for (const memberInput of membersInput) {
        const membershipId = toObjectId(memberInput.membershipId ?? memberInput.id);
        if (!membershipId) {
          return NextResponse.json({ error: 'Invalid membershipId in members array' }, { status: 400 });
        }
        incomingIds.add(String(membershipId));
        incomingMap.set(String(membershipId), { membershipId, data: memberInput });
      }

      for (const membership of currentMemberships) {
        if (!incomingIds.has(String(membership._id))) {
          await PlanMembership.findByIdAndUpdate(membership._id, { group: null }).exec();
          await removeMembershipFromGroup(membership._id as mongoose.Types.ObjectId);
          planIdsToRecalc.add(String(membership.plan));
        }
      }

      for (const incoming of incomingMap.values()) {
        const membership = await PlanMembership.findById(incoming.membershipId);
        if (!membership) {
          return NextResponse.json(
            { error: `Membership ${String(incoming.membershipId)} not found` },
            { status: 404 },
          );
        }

        if (String(membership.plan) !== String(group.plan)) {
          return NextResponse.json(
            { error: 'Membership plan does not match group plan', membershipId: String(incoming.membershipId) },
            { status: 400 },
          );
        }

        const data = incoming.data;
        if (data.status) membership.status = data.status;
        if (data.notificationStatus) membership.notificationStatus = data.notificationStatus;
        if (data.paymentStatus) membership.paymentStatus = data.paymentStatus;
        if (data.paymentUrl !== undefined) membership.paymentUrl = data.paymentUrl;
        if (data.paymentAmount !== undefined) membership.paymentAmount = data.paymentAmount;
        if (data.paymentCurrency) membership.paymentCurrency = data.paymentCurrency;
        if (data.paymentOrderId !== undefined) membership.paymentOrderId = data.paymentOrderId;
        if (data.paymentId !== undefined) membership.paymentId = data.paymentId;
        if (data.paymentSignature !== undefined) membership.paymentSignature = data.paymentSignature;
        if (data.paidAt) membership.paidAt = new Date(data.paidAt);
        if (data.joinedAt) membership.joinedAt = new Date(data.joinedAt);

        membership.group = objectId;
        await membership.save();
        planIdsToRecalc.add(String(membership.plan));

        await ensureGroupMembershipEntry(objectId, membership._id);
      }
    }

    await group.save();

    if (planIdsToRecalc.size > 0) {
      for (const planId of planIdsToRecalc) {
        await recalcPlanMemberCount(planId);
      }
    } else {
      await recalcPlanMemberCount(group.plan);
    }

    if (!('status' in body)) {
      await refreshGroupStatus(group._id);
    }

    const [freshGroup, memberships] = await Promise.all([
      Group.findById(group._id).populate('plan').lean(),
      PlanMembership.find({ group: group._id }).populate('user').lean(),
    ]);

    return NextResponse.json({
      message: 'Group updated successfully',
      data: formatGroupResponse(freshGroup, memberships),
    });
  } catch (error: any) {
    console.error('Update admin group error:', error);
    return NextResponse.json(
      { error: 'Failed to update group', details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid group id' }, { status: 400 });
    }

    await connectDB();

    const group = await Group.findById(objectId).lean();
    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }

    const memberships = await PlanMembership.find({ group: objectId }).lean();
    const planIds = new Set<string>();

    for (const membership of memberships) {
      planIds.add(String(membership.plan));
      await PlanMembership.findByIdAndUpdate(membership._id, { group: null }).exec();
      await removeMembershipFromGroup(membership._id as mongoose.Types.ObjectId);
    }

    await Group.findByIdAndDelete(objectId);

    if (planIds.size > 0) {
      for (const planId of planIds) {
        await recalcPlanMemberCount(planId);
      }
    } else if (group.plan) {
      await recalcPlanMemberCount(group.plan as mongoose.Types.ObjectId);
    }

    return NextResponse.json({ message: 'Group deleted successfully' });
  } catch (error: any) {
    console.error('Delete admin group error:', error);
    return NextResponse.json(
      { error: 'Failed to delete group', details: error.message },
      { status: 500 },
    );
  }
}


