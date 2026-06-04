import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Plan from '@/models/Plan';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';
import { toObjectId } from '@/lib/admin/utils';

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
    }

    await connectDB();

    const plan = await Plan.findById(objectId).lean();
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    const [memberships, groups] = await Promise.all([
      PlanMembership.find({ plan: objectId }).populate('user').populate('group').lean(),
      Group.find({ plan: objectId }).lean(),
    ]);

    const membershipDetails = memberships.map((membership) => ({
      id: String(membership._id),
      status: membership.status,
      notificationStatus: membership.notificationStatus,
      paymentStatus: membership.paymentStatus,
      paymentAmount: membership.paymentAmount,
      paymentCurrency: membership.paymentCurrency,
      user: membership.user
        ? {
            id: String((membership.user as any)._id),
            name: (membership.user as any).name,
            email: (membership.user as any).email,
            username: (membership.user as any).username,
          }
        : null,
      group: membership.group
        ? {
            id: String((membership.group as any)._id),
            status: (membership.group as any).status,
            cycle: (membership.group as any).cycle,
          }
        : null,
      joinedAt: membership.joinedAt,
      paidAt: membership.paidAt,
      createdAt: membership.createdAt,
      updatedAt: membership.updatedAt,
    }));

    const groupDetails = groups.map((group) => ({
      id: String(group._id),
      status: group.status,
      cycle: group.cycle,
      membersCount: group.members?.length ?? 0,
      planSnapshot: group.planSnapshot,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
    }));

    return NextResponse.json({
      data: {
        id: String(plan._id),
        service: plan.service,
        type: plan.type,
        originalPrice: plan.originalPrice,
        groupPrice: plan.groupPrice,
        maxMembers: plan.maxMembers,
        currentMembers: plan.currentMembers,
        timeLeft: plan.timeLeft,
        savings: plan.savings,
        logo: plan.logo,
        color: plan.color,
        bgColor: plan.bgColor,
        textColor: plan.textColor,
        borderColor: plan.borderColor,
        isActive: plan.isActive,
        createdAt: plan.createdAt,
        updatedAt: plan.updatedAt,
        memberships: membershipDetails,
        groups: groupDetails,
      },
    });
  } catch (error: any) {
    console.error('Fetch admin plan error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch plan', details: error.message },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const plan = await Plan.findById(objectId);
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    const allowedFields = [
      'service',
      'type',
      'originalPrice',
      'groupPrice',
      'maxMembers',
      'currentMembers',
      'timeLeft',
      'savings',
      'logo',
      'color',
      'bgColor',
      'textColor',
      'borderColor',
      'isActive',
    ] as const;

    for (const field of allowedFields) {
      if (field in body) {
        (plan as any)[field] = body[field];
      }
    }

    await plan.save();

    return NextResponse.json({
      message: 'Plan updated successfully',
      data: {
        id: String(plan._id),
        service: plan.service,
        type: plan.type,
        originalPrice: plan.originalPrice,
        groupPrice: plan.groupPrice,
        maxMembers: plan.maxMembers,
        currentMembers: plan.currentMembers,
        timeLeft: plan.timeLeft,
        savings: plan.savings,
        logo: plan.logo,
        color: plan.color,
        bgColor: plan.bgColor,
        textColor: plan.textColor,
        borderColor: plan.borderColor,
        isActive: plan.isActive,
        createdAt: plan.createdAt,
        updatedAt: plan.updatedAt,
      },
    });
  } catch (error: any) {
    console.error('Update admin plan error:', error);
    return NextResponse.json(
      { error: 'Failed to update plan', details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const objectId = toObjectId(params.id);
    if (!objectId) {
      return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
    }

    await connectDB();

    const [plan, membershipCount, groupCount] = await Promise.all([
      Plan.findById(objectId).lean(),
      PlanMembership.countDocuments({ plan: objectId }),
      Group.countDocuments({ plan: objectId }),
    ]);

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    if (membershipCount > 0 || groupCount > 0) {
      return NextResponse.json(
        {
          error: 'Plan cannot be deleted while memberships or groups reference it',
          memberships: membershipCount,
          groups: groupCount,
        },
        { status: 409 },
      );
    }

    await Plan.findByIdAndDelete(objectId);

    return NextResponse.json({ message: 'Plan deleted successfully' });
  } catch (error: any) {
    console.error('Delete admin plan error:', error);
    return NextResponse.json(
      { error: 'Failed to delete plan', details: error.message },
      { status: 500 },
    );
  }
}


