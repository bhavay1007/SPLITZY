import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Group from '@/models/Group';
import { getMembershipStatsForUsers } from '@/lib/admin/utils';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query')?.trim();

    if (!query) {
      return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
    }

    await connectDB();

    const regex = new RegExp(escapeRegExp(query), 'i');
    const objectId = mongoose.Types.ObjectId.isValid(query) ? new mongoose.Types.ObjectId(query) : null;

    const [users, groups] = await Promise.all([
      User.find({
        $or: [
          { name: regex },
          { email: regex },
          { username: regex },
          ...(objectId ? [{ _id: objectId }] : []),
        ],
      })
        .limit(20)
        .lean(),
      Group.find({
        $or: [
          { 'planSnapshot.service': regex },
          { 'planSnapshot.type': regex },
          ...(objectId ? [{ _id: objectId }] : []),
        ],
      })
        .limit(20)
        .lean(),
    ]);

    const userIds = users.map((user) => user._id as mongoose.Types.ObjectId);
    const membershipStats = await getMembershipStatsForUsers(userIds);

    const userResults = users.map((user) => {
      const stats = membershipStats.get(String(user._id)) ?? {
        groupsJoined: 0,
        totalSaved: 0,
        totalSpent: 0,
      };

      return {
        id: String(user._id),
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        phoneVerified: user.phoneVerified,
        role: user.role,
        status: user.banned ? 'Banned' : 'Active',
        groupsJoined: stats.groupsJoined,
        totalSaved: Number(stats.totalSaved.toFixed(2)),
        totalSpent: Number(stats.totalSpent.toFixed(2)),
        joinedDate: user.createdAt,
        lastUpdated: user.updatedAt,
        isVerified: user.isVerified,
        bannedAt: user.bannedAt,
      };
    });

    const groupResults = groups.map((group) => {
      const currentMembers = group.members?.length ?? 0;
      const maxMembers = group.planSnapshot?.maxMembers ?? 0;
      const progress = maxMembers > 0 ? Math.round((currentMembers / maxMembers) * 100) : 0;
      const paidMembers = group.members?.filter((member) => member.paymentStatus === 'paid').length ?? 0;
      const revenue = paidMembers * (group.planSnapshot?.groupPrice ?? 0);

      const members = (group.members ?? []).map((member) => ({
        userId: String(member.user),
        name: member.name,
        email: member.email,
        joinedAt: member.joinedAt,
        status: member.status,
        paymentStatus: member.paymentStatus,
      }));

      return {
        id: String(group._id),
        service: group.planSnapshot?.service,
        type: group.planSnapshot?.type,
        status: group.status,
        cycle: group.cycle,
        currentMembers,
        maxMembers,
        progress,
        revenue: Number(revenue.toFixed(2)),
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
        members,
      };
    });

    return NextResponse.json({
      query,
      users: userResults,
      groups: groupResults,
    });
  } catch (error: any) {
    console.error('Admin search error:', error);
    return NextResponse.json(
      { error: 'Search failed', details: error.message },
      { status: 500 },
    );
  }
}


