import { NextResponse } from 'next/server';
import { getBureauxNumberForPayment } from '@/lib/bureaux';
import {
  allowRate,
  clientIp,
  isAllowedSiteOrigin,
} from '@/lib/abuse-guard';

const HOUR = 60 * 60 * 1000;

export const runtime = 'nodejs';

/**
 * After guest checkout — resolve the new Bureaux No. for the claim screen.
 * Body: { paymentIntent: string, clientSecret: string }, from the payment just made.
 */
export async function POST(request: Request) {
  let paymentIntent: string | null = null;
  let clientSecret: string | null = null;
  try {
    const body = (await request.json()) as {
      paymentIntent?: unknown;
      clientSecret?: unknown;
    };
    if (typeof body.paymentIntent === 'string') paymentIntent = body.paymentIntent;
    if (typeof body.clientSecret === 'string') clientSecret = body.clientSecret;
  } catch {
    return NextResponse.json({ error: 'badRequest' }, { status: 400 });
  }

  if (!paymentIntent || !clientSecret) {
    return NextResponse.json({ error: 'badRequest' }, { status: 400 });
  }

  if (!isAllowedSiteOrigin(request.headers.get('origin'))) {
    return NextResponse.json({ error: 'rateLimited' }, { status: 403 });
  }

  const ip = clientIp((name) => request.headers.get(name));
  if (!allowRate(`join-number:ip:${ip}`, 12, HOUR)) {
    return NextResponse.json({ error: 'rateLimited' }, { status: 429 });
  }

  const number = await getBureauxNumberForPayment(paymentIntent, clientSecret);
  return NextResponse.json({ number });
}
