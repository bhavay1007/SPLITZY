import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Group from '@/models/Group';
import PlanMembership from '@/models/PlanMembership';
import { getMembershipStatsForUsers } from '@/lib/admin/utils';
import mongoose from 'mongoose';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

function getStartOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function getStartOfWeek() {
  const date = getStartOfToday();
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // ISO week starts on Monday
  date.setDate(diff);
  return date;
}

function getStartOfMonth() {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

async function calculateRevenue(match: Record<string, unknown>) {
  const pipeline = [
    {
      $match: {
        paymentStatus: 'paid',
        ...match,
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

async function calculateMembershipCounts(match: Record<string, unknown>) {
  const pipeline = [
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
      },
    },
  ];

  const result = await PlanMembership.aggregate(pipeline);
  return result[0]?.total ?? 0;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const startOfToday = getStartOfToday();
    const startOfWeek = getStartOfWeek();
    const startOfMonth = getStartOfMonth();

    const [
      totalUsers,
      newUsersToday,
      newUsersThisWeek,
      newUsersThisMonth,
      activeGroups,
      pendingGroups,
      groupsFilledToday,
      totalRevenue,
      todayRevenue,
      weekRevenue,
      monthRevenue,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: startOfToday } }),
      User.countDocuments({ createdAt: { $gte: startOfWeek } }),
      User.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Group.countDocuments({ status: { $in: ['active', 'pending_payment'] } }),
      Group.countDocuments({ status: 'pending_payment' }),
      Group.countDocuments({
        updatedAt: { $gte: startOfToday },
        $expr: {
          $gte: [{ $size: '$members' }, '$planSnapshot.maxMembers'],
        },
      }),
      calculateRevenue({}),
      calculateRevenue({ paidAt: { $gte: startOfToday } }),
      calculateRevenue({ paidAt: { $gte: startOfWeek } }),
      calculateRevenue({ paidAt: { $gte: startOfMonth } }),
    ]);

    const [recentUsers, activeGroupDocs] = await Promise.all([
      User.find().sort({ createdAt: -1 }).limit(10).lean(),
      Group.find({ status: { $in: ['active', 'pending_payment'] } })
        .sort({ updatedAt: -1 })
        .limit(10)
        .populate('plan')
        .lean(),
    ]);

    const recentUserIds = recentUsers.map((user) => user._id as mongoose.Types.ObjectId);
    const recentUserStats = await getMembershipStatsForUsers(recentUserIds);

    const recentUserData = recentUsers.map((user) => {
      const stats = recentUserStats.get(String(user._id)) ?? {
        groupsJoined: 0,
        totalSaved: 0,
        totalSpent: 0,
      };

      return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        username: user.username,
        createdAt: user.createdAt,
        groupsJoined: stats.groupsJoined,
        totalSaved: Number(stats.totalSaved.toFixed(2)),
        totalSpent: Number(stats.totalSpent.toFixed(2)),
        status: user.banned ? 'Banned' : 'Active',
        role: user.role,
      };
    });

    const activeGroupsData = activeGroupDocs.map((group) => {
      const maxMembers = group.planSnapshot?.maxMembers ?? (group.plan as any)?.maxMembers ?? 0;
      const currentMembers = group.members?.length ?? 0;
      const progress = maxMembers > 0 ? Math.round((currentMembers / maxMembers) * 100) : 0;
      const paidMembers = group.members?.filter((member) => member.paymentStatus === 'paid').length ?? 0;
      const revenue = paidMembers * (group.planSnapshot?.groupPrice ?? (group.plan as any)?.groupPrice ?? 0);

      return {
        id: String(group._id),
        service: group.planSnapshot?.service ?? (group.plan as any)?.service,
        type: group.planSnapshot?.type ?? (group.plan as any)?.type,
        members: `${currentMembers}/${maxMembers}`,
        progress,
        timeLeft: group.planSnapshot?.timeLeft ?? null,
        revenue: Number(revenue.toFixed(2)),
        updatedAt: group.updatedAt,
      };
    });

    const [membershipsToday, membershipsWeek, membershipsMonth] = await Promise.all([
      calculateMembershipCounts({ createdAt: { $gte: startOfToday } }),
      calculateMembershipCounts({ createdAt: { $gte: startOfWeek } }),
      calculateMembershipCounts({ createdAt: { $gte: startOfMonth } }),
    ]);

    const [
      totalGroupsCreated,
      activeSubscriptions,
      completedGroups,
      awaitingActivationGroups,
      averageGroupSizeData,
    ] = await Promise.all([
      Group.countDocuments(),
      PlanMembership.countDocuments({ status: 'active' }),
      Group.countDocuments({ status: 'completed' }),
      Group.countDocuments({ status: 'awaiting_activation' }),
      Group.aggregate([
        {
          $project: {
            memberCount: { $size: { $ifNull: ['$members', []] } },
          },
        },
        {
          $group: {
            _id: null,
            averageMembers: {
              $avg: '$memberCount',
            },
          },
        },
      ]),
    ]);

    const averageGroupSize = averageGroupSizeData?.[0]?.averageMembers ?? 0;

    return NextResponse.json({
      stats: {
        totalUsers,
        newUsersToday,
        newUsersThisWeek,
        newUsersThisMonth,
        activeGroups,
        pendingGroups,
        groupsFilledToday,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        todayRevenue: Number(todayRevenue.toFixed(2)),
        weekRevenue: Number(weekRevenue.toFixed(2)),
        monthRevenue: Number(monthRevenue.toFixed(2)),
        membershipsCreatedToday: membershipsToday,
        membershipsCreatedThisWeek: membershipsWeek,
        membershipsCreatedThisMonth: membershipsMonth,
      },
      recentUsers: recentUserData,
      activeGroups: activeGroupsData,
      platformStats: {
        totalGroupsCreated,
        activeSubscriptions,
        completedGroups,
        awaitingActivationGroups,
        averageGroupSize: Number(averageGroupSize.toFixed(2)),
      },
    });
  } catch (error: any) {
    console.error('Fetch admin dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to load dashboard data', details: error.message },
      { status: 500 },
    );
  }
}


