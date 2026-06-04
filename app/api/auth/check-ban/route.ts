import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

function buildBanNotice(user: any) {
  if (!user?.banned) {
    return null;
  }

  const history = Array.isArray(user.banHistory) ? user.banHistory : [];
  const latestBan = history.length > 0 ? history[history.length - 1] : null;

  const groups = Array.isArray(latestBan?.groups)
    ? latestBan!.groups.map((group: any) => ({
        id: group?.id ? String(group.id) : group?._id ? String(group._id) : undefined,
        name: group?.name ?? 'Group',
      }))
    : [];

  return {
    reason: user.banReason ?? latestBan?.reason ?? 'You have been removed from a group.',
    bannedAt: user.bannedAt ?? latestBan?.createdAt ?? null,
    groups,
  };
}

export async function POST(request: NextRequest) {
  try {
    const { identifier } = await request.json();

    if (!identifier || typeof identifier !== 'string') {
      return NextResponse.json(
        { error: 'Identifier is required' },
        { status: 400 },
      );
    }

    await connectDB();

    const query = identifier.includes('@')
      ? { email: identifier.toLowerCase() }
      : { username: identifier.toLowerCase() };

    const user = await User.findOne(query)
      .select('banned banReason bannedAt banHistory username email')
      .lean();

    if (!user || !user.banned) {
      return NextResponse.json({ banned: false }, { status: 200 });
    }

    return NextResponse.json(
      {
        banned: true,
        notice: buildBanNotice(user),
      },
      { status: 200 },
    );
  } catch (error: any) {
    console.error('Check ban status error:', error);
    return NextResponse.json(
      { error: 'Failed to check ban status' },
      { status: 500 },
    );
  }
}


