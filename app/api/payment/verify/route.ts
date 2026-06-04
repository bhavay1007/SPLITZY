import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Plan from '@/models/Plan';
import PlanMembership from '@/models/PlanMembership';
import User from '@/models/User';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const planId = searchParams.get('planId');
    const membershipId = searchParams.get('membershipId');

    if (!planId || !membershipId) {
      return NextResponse.json(
        { error: 'Plan ID and Membership ID are required' },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(planId) || !mongoose.Types.ObjectId.isValid(membershipId)) {
      return NextResponse.json(
        { error: 'Invalid ID format' },
        { status: 400 }
      );
    }

    // Get user
    const user = await User.findOne({ email: session.user.email });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Find membership
    const membership = await PlanMembership.findOne({
      _id: membershipId,
      user: user._id,
      plan: planId,
    }).populate('plan');

    if (!membership) {
      return NextResponse.json(
        { error: 'Membership not found or you do not have access to this payment' },
        { status: 404 }
      );
    }

    // Check if membership is in correct status for payment
    if (membership.notificationStatus !== 'notified' && membership.notificationStatus !== 'payment_pending') {
      return NextResponse.json(
        { error: 'This membership is not ready for payment' },
        { status: 400 }
      );
    }

    const plan = membership.plan as any;

    return NextResponse.json(
      {
        success: true,
        plan: {
          id: plan._id.toString(),
          service: plan.service,
          type: plan.type,
          originalPrice: plan.originalPrice,
          groupPrice: plan.groupPrice,
          maxMembers: plan.maxMembers,
          currentMembers: plan.currentMembers,
        },
        membership: {
          id: membership._id.toString(),
          notificationStatus: membership.notificationStatus,
          notifiedAt: membership.notifiedAt,
          paymentUrl: membership.paymentUrl,
          paymentStatus: membership.paymentStatus,
          paymentOrderId: membership.paymentOrderId,
          paymentId: membership.paymentId,
          paidAt: membership.paidAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { error: 'An error occurred while verifying payment' },
      { status: 500 }
    );
  }
}

