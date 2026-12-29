import { NextResponse } from 'next/server';
import { allowRate, clientIp, isAllowedSiteOrigin } from '@/lib/abuse-guard';
import { alertProblem } from '@/lib/error-alert';
import { alertDeps } from '@/lib/error-alert-deps';

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** A page crashed in someone's browser. See lib/report-crash.ts. */
export async function POST(request: Request) {
  const done = new NextResponse(null, { status: 204 });
  if (!isAllowedSiteOrigin(request.headers.get('origin'))) return done;
  const ip = clientIp((name) => request.headers.get(name));
  if (!allowRate(`crash:${ip}`, 5, 10 * 60 * 1000)) return done;

  const raw = await request.text().catch(() => '');
  if (!raw || raw.length > 4000) return done;
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return done;
  }
  const message = text(body?.message, 500);
  const path = text(body?.path, 300);
  if (!message || !path.startsWith('/')) return done;

  console.error('[fjorr] browser crash:', JSON.stringify({ message, path: path.split(/[?#]/)[0] }));
  if (process.env.VERCEL_ENV === 'production') {
    await alertProblem(alertDeps(), { kind: 'browser', message, path });
  }
  return done;
}
