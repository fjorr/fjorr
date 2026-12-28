import { NextResponse } from 'next/server';
import { emailDeps } from '@/lib/email';
import { sendTest, sendToList } from '@/lib/email/postmark';
import { FROM_ADDRESS, newFilmVars } from '@/lib/email/render';
import { isSignedRefresh } from '@/lib/refresh-signature';
import { createServiceClient } from '@/lib/supabase/service';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * The Fjorr app calls this when Thor sends the new film email.
 * {slug, action}: "test" sends one copy to Fjorr's inbox, "send" goes to the newsletter list.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { slug?: unknown; action?: unknown } | null;
  const slug = typeof body?.slug === 'string' ? body.slug : '';
  const action = body?.action === 'send' || body?.action === 'test' ? body.action : null;
  const { headers } = request;
  if (
    !action ||
    !/^[a-z0-9-]{1,80}$/.test(slug) ||
    !isSignedRefresh(
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      headers.get('x-fjorr-at'),
      headers.get('x-fjorr-signature'),
      Date.now(),
      `fjorr-new-film:${action}:${slug}`
    )
  ) {
    return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  }

  try {
    const { data: film, error } = await createServiceClient()
      .from('film')
      .select('id, slug, name, teaser, description, runtime, blok_ogrf, status, release_date')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!film) return NextResponse.json({ error: 'The film isn’t on fjorr.com' }, { status: 404 });
    const ready = newFilmVars(film);
    if ('problem' in ready) return NextResponse.json({ error: ready.problem }, { status: 409 });

    const deps = emailDeps();
    if (action === 'test') {
      await sendTest(deps, { id: 'new-film', to: FROM_ADDRESS, vars: ready.vars });
      return NextResponse.json({ ok: true, to: FROM_ADDRESS });
    }
    const result = await sendToList(deps, { id: 'new-film', about: String(film.id), vars: ready.vars });
    return NextResponse.json({ ok: !result.problem, ...result });
  } catch (err) {
    console.error('new film email failed:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
