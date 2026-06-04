import { NextRequest, NextResponse } from 'next/server';

export async function POST(_: NextRequest) {
  return NextResponse.json(
    {
      error: 'Deprecated endpoint. Use /api/payment/order to initiate payments.',
    },
    { status: 410 }
  );
}

