import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Plan from '@/models/Plan';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBoolean(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const isActive = parseBoolean(searchParams.get('isActive'));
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

    if (search) {
      const regex = new RegExp(escapeRegExp(search), 'i');
      query.$or = [{ service: regex }, { type: regex }];
      if (mongoose.Types.ObjectId.isValid(search)) {
        (query.$or as unknown[]).push({ _id: new mongoose.Types.ObjectId(search) });
      }
    }

    if (typeof isActive === 'boolean') {
      query.isActive = isActive;
    }

    const [plans, total] = await Promise.all([
      Plan.find(query).sort(sort).skip(skip).limit(limit).lean(),
      Plan.countDocuments(query),
    ]);

    const planIds = plans.map((plan) => plan._id as mongoose.Types.ObjectId);

    const [membershipCounts, groupCounts] = await Promise.all([
      PlanMembership.aggregate([
        { $match: { plan: { $in: planIds } } },
        {
          $group: {
            _id: '$plan',
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [{ $ne: ['$status', 'cancelled'] }, 1, 0],
              },
            },
          },
        },
      ]),
      Group.aggregate([
        { $match: { plan: { $in: planIds } } },
        {
          $group: {
            _id: '$plan',
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0],
              },
            },
          },
        },
      ]),
    ]);

    const membershipMap = new Map<string, { total: number; active: number }>();
    for (const item of membershipCounts) {
      membershipMap.set(String(item._id), {
        total: item.total ?? 0,
        active: item.active ?? 0,
      });
    }

    const groupMap = new Map<string, { total: number; active: number }>();
    for (const item of groupCounts) {
      groupMap.set(String(item._id), {
        total: item.total ?? 0,
        active: item.active ?? 0,
      });
    }

    const data = plans.map((plan) => {
      const membershipStats = membershipMap.get(String(plan._id)) ?? { total: 0, active: 0 };
      const groupStats = groupMap.get(String(plan._id)) ?? { total: 0, active: 0 };

      return {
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
        stats: {
          membershipsTotal: membershipStats.total,
          membershipsActive: membershipStats.active,
          groupsTotal: groupStats.total,
          groupsActive: groupStats.active,
        },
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
    console.error('Fetch admin plans error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch plans', details: error.message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const requiredFields: Array<keyof typeof body> = [
      'service',
      'type',
      'originalPrice',
      'groupPrice',
      'maxMembers',
      'timeLeft',
      'savings',
      'logo',
      'color',
      'bgColor',
      'textColor',
      'borderColor',
    ];

    for (const field of requiredFields) {
      if (body[field] === undefined || body[field] === null) {
        return NextResponse.json({ error: `Field "${String(field)}" is required` }, { status: 400 });
      }
    }

    await connectDB();

    const plan = new Plan({
      service: body.service,
      type: body.type,
      originalPrice: Number(body.originalPrice),
      groupPrice: Number(body.groupPrice),
      maxMembers: Number(body.maxMembers),
      currentMembers: Number(body.currentMembers ?? 0),
      timeLeft: body.timeLeft,
      savings: body.savings,
      logo: body.logo,
      color: body.color,
      bgColor: body.bgColor,
      textColor: body.textColor,
      borderColor: body.borderColor,
      isActive: body.isActive ?? true,
    });

    await plan.save();

    return NextResponse.json(
      {
        message: 'Plan created successfully',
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
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error('Create admin plan error:', error);
    return NextResponse.json(
      { error: 'Failed to create plan', details: error.message },
      { status: 500 },
    );
  }
}


