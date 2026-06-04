import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { getMembershipStatsForUsers, sanitizeUser } from '@/lib/admin/utils';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseSortParam(sortParam: string | null): Record<string, 1 | -1> {
  if (!sortParam) {
    return { createdAt: -1 };
  }

  const sortEntries: Record<string, 1 | -1> = {};
  const fields = sortParam.split(',').map((field) => field.trim()).filter(Boolean);
  for (const field of fields) {
    if (!field) continue;
    if (field.startsWith('-')) {
      sortEntries[field.substring(1)] = -1;
    } else if (field.startsWith('+')) {
      sortEntries[field.substring(1)] = 1;
    } else {
      sortEntries[field] = 1;
    }
  }
  return Object.keys(sortEntries).length > 0 ? sortEntries : { createdAt: -1 };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const role = searchParams.get('role')?.trim();
    const banned = searchParams.get('banned');
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
    const limitParam = Number.parseInt(searchParams.get('limit') ?? '20', 10) || 20;
    const limit = Math.min(100, Math.max(1, limitParam));
    const skip = (page - 1) * limit;
    const sort = parseSortParam(searchParams.get('sort'));

    await connectDB();

    const query: Record<string, unknown> = {};

    if (search) {
      const regex = new RegExp(escapeRegExp(search), 'i');
      const orConditions: unknown[] = [
        { name: regex },
        { email: regex },
        { username: regex },
        { phone: regex },
      ];

      if (mongoose.Types.ObjectId.isValid(search)) {
        orConditions.push({ _id: new mongoose.Types.ObjectId(search) });
      }

      query.$or = orConditions;
    }

    if (role) {
      query.role = role;
    }

    if (banned === 'true') {
      query.banned = true;
    } else if (banned === 'false') {
      query.banned = false;
    }

    const [users, total] = await Promise.all([
      User.find(query).sort(sort).skip(skip).limit(limit).lean(),
      User.countDocuments(query),
    ]);

    const userIds = users.map((user) => user._id as mongoose.Types.ObjectId);
    const membershipStats = await getMembershipStatsForUsers(userIds);

    const data = users.map((user) => {
      const sanitized = sanitizeUser(user);
      const stats = membershipStats.get(String(user._id)) ?? {
        groupsJoined: 0,
        totalSaved: 0,
        totalSpent: 0,
      };

      return {
        ...sanitized,
        groupsJoined: stats.groupsJoined,
        totalSaved: Number(stats.totalSaved.toFixed(2)),
        totalSpent: Number(stats.totalSpent.toFixed(2)),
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
    console.error('Fetch admin users error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users', details: error.message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      username,
      email,
      password,
      role = 'user',
      phone,
      phoneVerified,
      bio,
      isVerified,
      banned,
      banReason,
    } = body;

    if (!name || !username) {
      return NextResponse.json(
        { error: 'Name and username are required' },
        { status: 400 },
      );
    }

    await connectDB();

    const user = new User({
      name,
      username,
      email,
      password,
      role,
      phone,
      phoneVerified: phoneVerified ?? false,
      bio,
      isVerified: isVerified ?? false,
      banned: banned ?? false,
      banReason: banned ? banReason ?? null : null,
      bannedAt: banned ? new Date() : null,
    });

    await user.save();

    return NextResponse.json(
      {
        message: 'User created successfully',
        data: sanitizeUser(user.toObject()),
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error('Create admin user error:', error);

    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern ?? {})[0] ?? 'field';
      return NextResponse.json(
        { error: `Duplicate value for ${field}. Please use a unique ${field}.` },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: 'Failed to create user', details: error.message },
      { status: 500 },
    );
  }
}


