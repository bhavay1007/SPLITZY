import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';

import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/lib/mongodb';
import { getRazorpayClient } from '@/lib/razorpay';
import Plan from '@/models/Plan';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';
import User from '@/models/User';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        { error: 'Razorpay is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.' },
        { status: 500 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { membershipId } = body;

    if (!membershipId) {
      return NextResponse.json({ error: 'Membership ID is required' }, { status: 400 });
    }

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      return NextResponse.json({ error: 'Invalid membership ID format' }, { status: 400 });
    }

    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const membership = await PlanMembership.findOne({
      _id: membershipId,
      user: user._id,
    });

    if (!membership) {
      return NextResponse.json({ error: 'Membership not found' }, { status: 404 });
    }

    if (membership.paymentStatus === 'paid') {
      return NextResponse.json(
        {
          success: true,
          message: 'Payment already completed for this membership.',
          membership: {
            id: membership._id.toString(),
            paymentStatus: membership.paymentStatus,
            paymentId: membership.paymentId,
          },
        },
        { status: 200 }
      );
    }

    if (membership.notificationStatus !== 'notified' && membership.notificationStatus !== 'payment_pending') {
      return NextResponse.json(
        { error: 'This membership is not ready for payment.' },
        { status: 400 }
      );
    }

    const plan = await Plan.findById(membership.plan);

    if (!plan) {
      return NextResponse.json({ error: 'Plan details not found' }, { status: 404 });
    }

    const amountInPaise = Math.round(plan.groupPrice * 100);

    if (Number.isNaN(amountInPaise) || amountInPaise <= 0) {
      return NextResponse.json(
        { error: 'Invalid plan price configured for this membership.' },
        { status: 400 }
      );
    }

    const razorpay = getRazorpayClient();

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `membership_${membership._id.toString()}`,
      notes: {
        membershipId: membership._id.toString(),
        planId: plan._id.toString(),
        planService: plan.service,
        userId: user._id.toString(),
      },
    });

    membership.paymentStatus = 'created';
    membership.paymentOrderId = order.id;
    membership.paymentAmount = order.amount;
    membership.paymentCurrency = order.currency;
    membership.paymentAttempts = order.attempts ?? 0;
    membership.notificationStatus = 'payment_pending';
    await membership.save();

    if (membership.group) {
      await Group.updateOne(
        { _id: membership.group, 'members.membership': membership._id },
        {
          $set: {
            'members.$.paymentStatus': 'created',
            'members.$.notificationStatus': 'payment_pending',
          },
        }
      );
    }

    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          receipt: order.receipt,
        },
        razorpayKey: process.env.RAZORPAY_KEY_ID,
        membership: {
          id: membership._id.toString(),
          paymentStatus: membership.paymentStatus,
        },
        user: {
          name: user.name,
          email: user.email,
          contact: user.phone,
        },
        plan: {
          service: plan.service,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error creating Razorpay order:', error);
    return NextResponse.json(
      { error: 'Failed to create payment order.' },
      { status: 500 }
    );
  }
}



