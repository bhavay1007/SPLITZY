import twilio from 'twilio';
import connectDB from '@/lib/mongodb';
import PlanMembership from '@/models/PlanMembership';
import Plan from '@/models/Plan';
import Group from '@/models/Group';

interface NotificationResult {
  success: boolean;
  notifiedCount: number;
  errors: string[];
}

/**
 * Send SMS notifications to selected members when a plan becomes full
 * Uses FCFS (First Come First Serve) - selects members based on joinedAt timestamp
 */
export async function notifyPlanFullMembers(planId: string): Promise<NotificationResult> {
  const results: NotificationResult = {
    success: true,
    notifiedCount: 0,
    errors: [],
  };

  try {
    // connectDB is already called, but ensure connection
    try {
      await connectDB();
    } catch (err) {
      // Connection might already exist, continue
    }

    // Find the plan
    const plan = await Plan.findById(planId);
    if (!plan) {
      results.errors.push('Plan not found');
      results.success = false;
      return results;
    }

    // Get all members sorted by joinedAt (FCFS - First Come First Serve)
    const allMemberships = await PlanMembership.find({
      plan: planId,
      status: 'pending',
      notificationStatus: 'pending',
    })
      .populate('user')
      .sort({ joinedAt: 1 }) // Sort by earliest join first
      .limit(plan.maxMembers); // Only select the required number

    if (allMemberships.length === 0) {
      return results;
    }

    // Twilio configuration
    const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    const hasTwilio = twilioAccountSid && twilioAuthToken && twilioPhoneNumber;

    // Base URL for payment page
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const paymentUrl = `${baseUrl}/payment?planId=${planId}&membershipId=`;

    const membershipRecords: {
      membership: typeof allMemberships[number];
      user: any;
      paymentUrl: string;
    }[] = [];

    // Prepare notifications and membership updates
    for (const membership of allMemberships) {
      const user = membership.user as any; // Type assertion for populated user

      if (!user || !user.phone || !user.phoneVerified) {
        results.errors.push(`User ${user?._id?.toString() || membership.user} cannot be notified without a verified phone number.`);
        continue;
      }

      const membershipPaymentUrl = `${paymentUrl}${membership._id.toString()}`;

      membership.notificationStatus = 'notified';
      membership.notifiedAt = new Date();
      membership.paymentUrl = membershipPaymentUrl;
      membership.paymentStatus = 'pending';
      membership.paymentOrderId = null;
      membership.paymentId = null;
      membership.paymentSignature = null;
      membership.paymentAttempts = 0;
      membership.paidAt = null;

      membershipRecords.push({ membership, user, paymentUrl: membershipPaymentUrl });

      if (hasTwilio) {
        try {
          const client = twilio(twilioAccountSid!, twilioAuthToken!);

          const message = `Great news! Your ${plan.service} group is full and ready for payment. Complete your payment here: ${membershipPaymentUrl}. You have 24 hours to complete payment.`;

          await client.messages.create({
            body: message,
            from: twilioPhoneNumber!,
            to: user.phone,
          });

          console.log(`✅ SMS notification sent to ${user.phone} for plan ${plan.service}`);
        } catch (smsError: any) {
          console.error(`❌ Failed to send SMS to ${user.phone}:`, smsError.message);
          results.errors.push(`Failed to send SMS to ${user.phone}: ${smsError.message}`);
        }
      } else {
        // In development, log the notification
        console.log('='.repeat(50));
        console.log('PLAN FULL NOTIFICATION (Twilio not configured)');
        console.log('='.repeat(50));
        console.log(`Plan: ${plan.service}`);
        console.log(`User: ${user.name} (${user.phone})`);
        console.log(`Payment URL: ${membershipPaymentUrl}`);
        console.log('='.repeat(50));
      }

      results.notifiedCount++;
    }

    if (membershipRecords.length === 0) {
      return results;
    }

    // Determine next group cycle number for this plan
    const latestGroup = await Group.findOne({ plan: plan._id }).sort({ cycle: -1 }).lean();
    const nextCycle = latestGroup?.cycle ? latestGroup.cycle + 1 : 1;

    // Create group record capturing snapshot of plan and members
    const group = await Group.create({
      plan: plan._id,
      planSnapshot: {
        service: plan.service,
        type: plan.type,
        originalPrice: plan.originalPrice,
        groupPrice: plan.groupPrice,
        maxMembers: plan.maxMembers,
        logo: plan.logo,
      },
      status: 'pending_payment',
      cycle: nextCycle,
      members: membershipRecords.map(({ membership, user }) => ({
        user: user._id,
        name: user.name || user.email || 'Member',
        email: user.email || '',
        membership: membership._id,
        status: membership.status,
        notificationStatus: membership.notificationStatus,
        paymentStatus: membership.paymentStatus,
        joinedAt: membership.joinedAt,
        notifiedAt: membership.notifiedAt,
        paymentUrl: membership.paymentUrl,
      })),
    });

    // Persist membership updates and associate to group
    for (const { membership } of membershipRecords) {
      membership.group = group._id;
      await membership.save();
    }

    // Reset plan member count for next cohort
    plan.currentMembers = 0;
    await plan.save();

    return results;
  } catch (error: any) {
    console.error('Error in notifyPlanFullMembers:', error);
    results.success = false;
    results.errors.push(`System error: ${error.message}`);
    return results;
  }
}

/**
 * Get notification status for a user
 */
export async function getUserNotifications(userId: string) {
  try {
    await connectDB();

    const memberships = await PlanMembership.find({
      user: userId,
      notificationStatus: { $in: ['notified', 'payment_pending'] },
    })
      .populate('plan')
      .sort({ notifiedAt: -1 });

    return memberships.map((membership) => ({
      id: membership._id.toString(),
      planId: (membership.plan as any)._id.toString(),
      service: (membership.plan as any).service,
      type: (membership.plan as any).type,
      notificationStatus: membership.notificationStatus,
      notifiedAt: membership.notifiedAt,
      paymentUrl: membership.paymentUrl,
    }));
  } catch (error) {
    console.error('Error getting user notifications:', error);
    return [];
  }
}

