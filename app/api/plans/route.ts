import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Plan from '@/models/Plan';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    // Fetch all active plans
    const plans = await Plan.find({ isActive: true }).sort({ createdAt: -1 });

    // Convert to JSON and format response
    const plansData = plans.map((plan) => ({
      id: plan._id.toString(),
      service: plan.service,
      type: plan.type,
      originalPrice: plan.originalPrice,
      groupPrice: plan.groupPrice,
      maxMembers: plan.maxMembers,
      currentMembers: plan.currentMembers,
      timeLeft: plan.timeLeft,
      savings: plan.savings,
      logo: plan.logo,
      color: plan.color,
      bgColor: plan.bgColor,
      textColor: plan.textColor,
      borderColor: plan.borderColor,
    }));

    return NextResponse.json(
      {
        success: true,
        plans: plansData,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get plans error:', error);
    return NextResponse.json(
      { error: 'An error occurred while fetching plans' },
      { status: 500 }
    );
  }
}

