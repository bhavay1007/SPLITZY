import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import Group from '@/models/Group';
import { refreshGroupStatus, toObjectId } from '@/lib/admin/utils';

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      return NextResponse.json(
        { error: 'Razorpay webhook secret not configured.' },
        { status: 500 }
      );
    }

    const signature = request.headers.get('x-razorpay-signature');
    if (!signature) {
      return NextResponse.json({ error: 'Missing webhook signature.' }, { status: 400 });
    }

    const rawBody = await request.text();

    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (generatedSignature !== signature) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const paymentEntity = payload.payload?.payment?.entity ?? null;
    const orderEntity = payload.payload?.order?.entity ?? null;
    const orderId = paymentEntity?.order_id ?? orderEntity?.id ?? null;
    const paymentId = paymentEntity?.id ?? null;

    if (!orderId) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    await connectDB();

    const membership = await PlanMembership.findOne({ paymentOrderId: orderId });

    if (!membership) {
      console.warn('Webhook received for unknown order:', orderId);
      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (event === 'payment.captured' || event === 'order.paid') {
      membership.paymentStatus = 'paid';
      membership.paymentId = paymentId ?? membership.paymentId;
      membership.notificationStatus = 'completed';
      membership.status = 'active';
      membership.paidAt = new Date(paymentEntity?.created_at ? paymentEntity.created_at * 1000 : Date.now());
      await membership.save();

      if (membership.group) {
        const group = await Group.findOneAndUpdate(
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

        if (group) {
          await refreshGroupStatus(group._id);
        }
      }
    }

    if (event === 'payment.failed') {
      membership.paymentStatus = 'failed';
      membership.notificationStatus = 'payment_pending';
      membership.paymentAttempts += 1;
      await membership.save();

      if (membership.group) {
        await Group.updateOne(
          { _id: membership.group, 'members.membership': membership._id },
          {
            $set: {
              'members.$.paymentStatus': 'failed',
              'members.$.notificationStatus': 'payment_pending',
            },
          }
        );
        const groupId = toObjectId(String(membership.group));
        if (groupId) {
          await refreshGroupStatus(groupId);
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Razorpay webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';



