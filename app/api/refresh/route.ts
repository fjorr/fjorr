import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { isSignedRefresh } from '@/lib/refresh-signature';

/** The Fjorr app calls this after publishing, so the saved pages show the change at once. */
export async function POST(request: Request) {
  const { headers } = request;
  if (!isSignedRefresh(process.env.SUPABASE_SERVICE_ROLE_KEY, headers.get('x-fjorr-at'), headers.get('x-fjorr-signature'))) {
    return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  }
  for (const tag of ['film', 'artifact', 'home']) revalidateTag(tag, { expire: 0 });
  revalidatePath('/api/feed');
  revalidatePath('/sitemap.xml');
  return NextResponse.json({ ok: true });
}
