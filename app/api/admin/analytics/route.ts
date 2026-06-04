import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Group from '@/models/Group';
import PlanMembership from '@/models/PlanMembership';

interface DateRange {
  start: Date;
  end: Date;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function endOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

function subtractDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - days);
  return copy;
}

function startOfWeek(date: Date) {
  const copy = startOfDay(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  return copy;
}

function startOfMonth(date: Date) {
  const copy = startOfDay(date);
  copy.setDate(1);
  return copy;
}

function previousWeekRange(reference: Date): DateRange {
  const end = new Date(startOfWeek(reference));
  end.setMilliseconds(-1);
  const start = subtractDays(end, 6);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function previousMonthRange(reference: Date): DateRange {
  const startCurrentMonth = startOfMonth(reference);
  const end = new Date(startCurrentMonth);
  end.setMilliseconds(-1);
  const start = startOfMonth(new Date(startCurrentMonth.getFullYear(), startCurrentMonth.getMonth() - 1, 1));
  return { start, end };
}

async function revenueBetween(start: Date, end: Date) {
  const pipeline = [
    {
      $match: {
        paymentStatus: 'paid',
        paidAt: { $gte: start, $lte: end },
      },
    },
    {
      $lookup: {
        from: 'plans',
        localField: 'plan',
        foreignField: '_id',
        as: 'planDoc',
      },
    },
    {
      $unwind: {
        path: '$planDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $group: {
        _id: null,
        total: {
          $sum: {
            $cond: [
              { $gt: ['$paymentAmount', 0] },
              '$paymentAmount',
              { $ifNull: ['$planDoc.groupPrice', 0] },
            ],
          },
        },
      },
    },
  ];

  const result = await PlanMembership.aggregate(pipeline);
  return result[0]?.total ?? 0;
}

async function countGroupsFilledBetween(start: Date, end: Date) {
  const result = await Group.countDocuments({
    updatedAt: { $gte: start, $lte: end },
    $expr: {
      $gte: [{ $size: '$members' }, '$planSnapshot.maxMembers'],
    },
  });
  return result;
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const now = new Date();
    const todayStart = startOfDay(now);
    const yesterdayStart = startOfDay(subtractDays(now, 1));
    const yesterdayEnd = endOfDay(subtractDays(now, 1));
    const weekStart = startOfWeek(now);
    const lastWeek = previousWeekRange(now);
    const monthStart = startOfMonth(now);
    const lastMonth = previousMonthRange(now);

    const [
      revenueToday,
      revenueYesterday,
      revenueThisWeek,
      revenueLastWeek,
      revenueThisMonth,
      revenueLastMonth,
      usersToday,
      usersYesterday,
      usersThisWeek,
      usersLastWeek,
      usersThisMonth,
      usersLastMonth,
      groupsFilledToday,
      groupsFilledYesterday,
      groupsFilledThisWeek,
      groupsFilledLastWeek,
      topServices,
    ] = await Promise.all([
      revenueBetween(todayStart, now),
      revenueBetween(yesterdayStart, yesterdayEnd),
      revenueBetween(weekStart, now),
      revenueBetween(lastWeek.start, lastWeek.end),
      revenueBetween(monthStart, now),
      revenueBetween(lastMonth.start, lastMonth.end),
      User.countDocuments({ createdAt: { $gte: todayStart } }),
      User.countDocuments({ createdAt: { $gte: yesterdayStart, $lte: yesterdayEnd } }),
      User.countDocuments({ createdAt: { $gte: weekStart } }),
      User.countDocuments({ createdAt: { $gte: lastWeek.start, $lte: lastWeek.end } }),
      User.countDocuments({ createdAt: { $gte: monthStart } }),
      User.countDocuments({ createdAt: { $gte: lastMonth.start, $lte: lastMonth.end } }),
      countGroupsFilledBetween(todayStart, now),
      countGroupsFilledBetween(yesterdayStart, yesterdayEnd),
      countGroupsFilledBetween(weekStart, now),
      countGroupsFilledBetween(lastWeek.start, lastWeek.end),
      PlanMembership.aggregate([
        { $match: { paymentStatus: 'paid' } },
        {
          $lookup: {
            from: 'plans',
            localField: 'plan',
            foreignField: '_id',
            as: 'planDoc',
          },
        },
        { $unwind: '$planDoc' },
        {
          $group: {
            _id: '$planDoc.service',
            revenue: {
              $sum: {
                $cond: [
                  { $gt: ['$paymentAmount', 0] },
                  '$paymentAmount',
                  { $ifNull: ['$planDoc.groupPrice', 0] },
                ],
              },
            },
            groups: { $addToSet: '$group' },
          },
        },
        {
          $project: {
            _id: 0,
            service: '$_id',
            revenue: 1,
            groups: {
              $size: {
                $filter: {
                  input: '$groups',
                  as: 'groupId',
                  cond: { $ne: ['$$groupId', null] },
                },
              },
            },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
      ]),
    ]);

    return NextResponse.json({
      revenue: {
        today: Number(revenueToday.toFixed(2)),
        yesterday: Number(revenueYesterday.toFixed(2)),
        thisWeek: Number(revenueThisWeek.toFixed(2)),
        lastWeek: Number(revenueLastWeek.toFixed(2)),
        thisMonth: Number(revenueThisMonth.toFixed(2)),
        lastMonth: Number(revenueLastMonth.toFixed(2)),
      },
      users: {
        today: usersToday,
        yesterday: usersYesterday,
        thisWeek: usersThisWeek,
        lastWeek: usersLastWeek,
        thisMonth: usersThisMonth,
        lastMonth: usersLastMonth,
      },
      groups: {
        filledToday: groupsFilledToday,
        filledYesterday: groupsFilledYesterday,
        filledThisWeek: groupsFilledThisWeek,
        filledLastWeek: groupsFilledLastWeek,
      },
      topServices: topServices.map((service) => ({
        name: service.service,
        revenue: Number(service.revenue.toFixed(2)),
        groups: service.groups,
      })),
    });
  } catch (error: any) {
    console.error('Admin analytics error:', error);
    return NextResponse.json(
      { error: 'Failed to load analytics data', details: error.message },
      { status: 500 },
    );
  }
}


