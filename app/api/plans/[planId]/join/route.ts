import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Plan from '@/models/Plan';
import PlanMembership from '@/models/PlanMembership';
import User from '@/models/User';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { notifyPlanFullMembers } from '@/lib/notifications';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ planId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { planId } = await params;

    // Validate planId format
    if (!planId || !mongoose.Types.ObjectId.isValid(planId)) {
      return NextResponse.json(
        { error: 'Invalid plan ID' },
        { status: 400 }
      );
    }

    // Get user from database
    const user = await User.findOne({ email: session.user.email });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if phone is verified
    if (!user.phoneVerified) {
      return NextResponse.json(
        { error: 'Phone verification required', needsPhoneVerification: true },
        { status: 400 }
      );
    }

    // Find the plan
    const plan = await Plan.findById(planId);

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    if (!plan.isActive) {
      return NextResponse.json(
        { error: 'Plan is not active' },
        { status: 400 }
      );
    }

    // Check if plan is full
    if (plan.currentMembers >= plan.maxMembers) {
      return NextResponse.json(
        { error: 'Plan is full' },
        { status: 400 }
      );
    }

    // Check if user already joined this plan
    const existingMembership = await PlanMembership.findOne({
      user: user._id,
      plan: plan._id,
    });

    if (existingMembership) {
      return NextResponse.json(
        { error: 'You have already joined this plan' },
        { status: 400 }
      );
    }

    // Create membership record
    const membership = new PlanMembership({
      user: user._id,
      plan: plan._id,
      status: 'pending',
      notificationStatus: 'pending',
    });

    await membership.save();

    // Update plan member count
    plan.currentMembers += 1;
    const isFull = plan.currentMembers >= plan.maxMembers;
    await plan.save();

    // If plan is now full, notify selected members (FCFS)
    let notificationResult = null;
    if (isFull) {
      try {
        // Notify members asynchronously (don't block the response)
        notifyPlanFullMembers(planId).catch((error) => {
          console.error('Error notifying plan members:', error);
        });
        console.log(`✅ Plan ${plan.service} is full. Notifications are being sent to members.`);
      } catch (error) {
        console.error('Error triggering notifications:', error);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: isFull 
          ? 'Successfully joined the group! The group is now full. You will be notified if you are selected for payment.' 
          : 'Successfully joined the group!',
        plan: {
          id: plan._id.toString(),
          currentMembers: plan.currentMembers,
          maxMembers: plan.maxMembers,
          isFull: isFull,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Join plan error:', error);

    // Handle duplicate key error (unique constraint violation)
    if (error.code === 11000) {
      return NextResponse.json(
        { error: 'You have already joined this plan' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'An error occurred while joining the plan' },
      { status: 500 }
    );
  }
}

