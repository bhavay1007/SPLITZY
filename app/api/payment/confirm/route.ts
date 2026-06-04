import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import crypto from 'crypto';

import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';
import User from '@/models/User';
import { refreshGroupStatus } from '@/lib/admin/utils';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        { error: 'Razorpay secret not configured.' },
        { status: 500 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { membershipId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!membershipId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: 'Missing payment confirmation parameters.' },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      return NextResponse.json({ error: 'Invalid membership ID.' }, { status: 400 });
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
      return NextResponse.json({ error: 'Membership not found.' }, { status: 404 });
    }

    if (membership.paymentStatus === 'paid') {
      return NextResponse.json(
        {
          success: true,
          message: 'Payment already confirmed.',
          membership: {
            id: membership._id.toString(),
            paymentStatus: membership.paymentStatus,
            paymentId: membership.paymentId,
          },
        },
        { status: 200 }
      );
    }

    if (!membership.paymentOrderId || membership.paymentOrderId !== razorpayOrderId) {
      return NextResponse.json(
        { error: 'Order mismatch. Please retry payment.' },
        { status: 400 }
      );
    }

    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (generatedSignature !== razorpaySignature) {
      return NextResponse.json(
        { error: 'Signature verification failed.' },
        { status: 400 }
      );
    }

    membership.paymentStatus = 'paid';
    membership.paymentId = razorpayPaymentId;
    membership.paymentSignature = razorpaySignature;
    membership.notificationStatus = 'completed';
    membership.status = 'active';
    membership.paidAt = new Date();
    await membership.save();

    let groupUpdate = null;
    if (membership.group) {
      groupUpdate = await Group.findOneAndUpdate(
        { _id: membership.group, 'members.membership': membership._id },
        {
          $set: {
            'members.$.paymentStatus': 'paid',
            'members.$.status': 'active',
            'members.$.notificationStatus': 'completed',
            'members.$.paidAt': membership.paidAt,
          },
        },
        { new: true }
      );

      if (groupUpdate) {
        await refreshGroupStatus(groupUpdate._id);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Payment confirmed successfully.',
        membership: {
          id: membership._id.toString(),
          paymentStatus: membership.paymentStatus,
          paymentId: membership.paymentId,
          paidAt: membership.paidAt,
        },
        group: groupUpdate
          ? {
              id: groupUpdate._id.toString(),
              status: groupUpdate.status,
            }
          : null,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error confirming payment:', error);
    return NextResponse.json(
      { error: 'Failed to confirm payment. Please contact support.' },
      { status: 500 }
    );
  }
}



