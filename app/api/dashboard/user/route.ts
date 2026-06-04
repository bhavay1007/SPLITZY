import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import PlanMembership from '@/models/PlanMembership';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

function toCurrency(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) {
    return 0;
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email }).select('_id').lean();

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const memberships = await PlanMembership.find({ user: user._id })
      .populate('plan')
      .populate({
        path: 'group',
        select: 'planSnapshot status members',
      })
      .lean();

    const activeMemberships = memberships.filter((membership) => membership.status === 'active');
    const nonCancelledMemberships = memberships.filter((membership) => membership.status !== 'cancelled');

    const monthlySavings = activeMemberships.reduce((sum, membership) => {
      const plan = membership.plan as any;
      if (!plan?.originalPrice || !plan?.groupPrice) {
        return sum;
      }
      const savings = plan.originalPrice - plan.groupPrice;
      return savings > 0 ? sum + savings : sum;
    }, 0);

    const nextPaymentCandidate = memberships
      .filter((membership) => membership.paymentStatus !== 'paid')
      .sort((a, b) => {
        const aDate = new Date(a.notifiedAt ?? a.joinedAt ?? a.createdAt ?? 0).getTime();
        const bDate = new Date(b.notifiedAt ?? b.joinedAt ?? b.createdAt ?? 0).getTime();
        return aDate - bDate;
      })[0];

    let nextPayment: { amount: number; dueDate: Date | null } | null = null;
    if (nextPaymentCandidate) {
      const plan = nextPaymentCandidate.plan as any;
      const amount = nextPaymentCandidate.paymentAmount ?? plan?.groupPrice ?? 0;
      const dueDate = nextPaymentCandidate.notifiedAt
        ? new Date(nextPaymentCandidate.notifiedAt)
        : nextPaymentCandidate.joinedAt
          ? new Date(nextPaymentCandidate.joinedAt)
          : null;
      nextPayment = {
        amount: toCurrency(amount),
        dueDate,
      };
    }

    const groups = nonCancelledMemberships.map((membership) => {
      const plan = membership.plan as any;
      const group = membership.group as any;

      const fallbackMaxMembers = plan?.maxMembers ?? group?.planSnapshot?.maxMembers ?? 0;
      const memberCount = group?.members?.length ?? membership.members?.length ?? 0;

      return {
        id: group?._id ? String(group._id) : String(membership._id),
        name: group?.planSnapshot?.service ?? plan?.service ?? 'Group',
        type: group?.planSnapshot?.type ?? plan?.type ?? '',
        members: fallbackMaxMembers
          ? `${memberCount}/${fallbackMaxMembers}`
          : `${memberCount}`,
        monthlyPrice: toCurrency(plan?.groupPrice ?? membership.paymentAmount ?? 0),
        status: membership.status,
        paymentStatus: membership.paymentStatus,
      };
    });

    return NextResponse.json(
      {
        stats: {
          activeGroups: activeMemberships.length,
          monthlySavings: toCurrency(monthlySavings),
          subscriptions: nonCancelledMemberships.length,
          nextPayment,
        },
        groups,
      },
      { status: 200 },
    );
  } catch (error: any) {
    console.error('Fetch user dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500 },
    );
  }
}


