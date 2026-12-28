import { NextResponse } from 'next/server';
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import { createClient as createCookieClient } from '@/lib/supabase/server';
import { isMember } from '@/lib/bureaux-status';
import { parseViaMemberNumber } from '@/lib/voyage-via';
import {
  allowRate,
  clientIp,
  isAllowedSiteOrigin,
  markSeen,
  seenInWindow,
} from '@/lib/abuse-guard';

const TEN_MINUTES = 10 * 60 * 1000;
const SIX_HOURS = 6 * 60 * 60 * 1000;

function supabaseAnonKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

type FilmViewBody = {
  filmId?: string;
  viaMemberNumber?: number | string | null;
};

type MembershipClient = {
  from: (t: string) => {
    select: (cols: string) => {
      eq: (
        col: string,
        val: string
      ) => {
        maybeSingle: () => Promise<{
          data: {
            status?: string;
            current_period_end?: string | null;
            bureaux_number?: number | null;
            member_number?: number;
          } | null;
        }>;
      };
    };
  };
};

type FilmViewClient = MembershipClient & {
  rpc: (
    fn: string,
    args: { p_film_id: string; p_referred_by_member_number?: number }
  ) => Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
};

async function isMemberUser(
  supabase: MembershipClient,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('bureaux_memberships')
    .select('status, current_period_end, bureaux_number')
    .eq('user_id', userId)
    .maybeSingle();
  return isMember(
    data
      ? {
          status: data.status ?? null,
          current_period_end: data.current_period_end ?? null,
          bureaux_number: data.bureaux_number ?? null,
        }
      : null
  );
}

/** Member # for share/via — null when no profile number. */
async function shareViaMemberNumberForUser(
  supabase: MembershipClient,
  userId: string
): Promise<number | null> {
  const { data } = await supabase
    .from('profiles')
    .select('member_number')
    .eq('id', userId)
    .maybeSingle();
  const n = Number(data?.member_number);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

function mapResult(
  row: Record<string, unknown>,
  signedIn: boolean,
  memberNumber: number | null
) {
  const filmVersion = Number(row.film_version);
  const referred = row.referred_by_user_id
    ? String(row.referred_by_user_id)
    : null;
  const viewerRaw = row.viewer_number;
  const viewerNumber =
    viewerRaw == null || viewerRaw === ''
      ? null
      : Number(viewerRaw);
  return {
    viewer_number:
      viewerNumber != null && Number.isFinite(viewerNumber) && viewerNumber >= 1
        ? viewerNumber
        : null,
    recorded: Boolean(row.recorded),
    user_id: row.user_id ? String(row.user_id) : null,
    film_version:
      Number.isFinite(filmVersion) && filmVersion >= 1 ? filmVersion : 1,
    film_version_id: row.film_version_id
      ? String(row.film_version_id)
      : null,
    referred_by_user_id: referred,
    member_number: memberNumber,
    signed_in: signedIn,
  };
}

/**
 * Record a film view (Voyageur # when Bureaux member).
 * Prefers Authorization: Bearer <access_token> from the browser session.
 */
export async function POST(request: Request) {
  let filmId = '';
  let viaMemberNumber: number | null = null;
  try {
    const body = (await request.json()) as FilmViewBody;
    filmId = String(body?.filmId || '').trim();
    viaMemberNumber = parseViaMemberNumber(
      body?.viaMemberNumber != null ? String(body.viaMemberNumber) : null
    );
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  if (!filmId) {
    return NextResponse.json({ error: 'filmId required' }, { status: 400 });
  }

  if (!isAllowedSiteOrigin(request.headers.get('origin'))) {
    return NextResponse.json({ error: 'rateLimited' }, { status: 403 });
  }

  const ip = clientIp((name) => request.headers.get(name));
  const viewKey = `view:${ip}:${filmId}`;
  if (
    !allowRate(`view:ip:${ip}`, 40, TEN_MINUTES) ||
    seenInWindow(viewKey)
  ) {
    return NextResponse.json({ error: 'rateLimited' }, { status: 429 });
  }

  const rpcArgs: { p_film_id: string; p_referred_by_member_number?: number } = {
    p_film_id: filmId,
  };
  if (viaMemberNumber != null) {
    rpcArgs.p_referred_by_member_number = viaMemberNumber;
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = supabaseAnonKey();

  // A stale bearer must not block the cookie session, which can still refresh.
  let supabase: FilmViewClient | null = null;
  let user: { id: string } | null = null;

  if (bearer) {
    const bearerClient = createSupabaseJsClient(url, key, {
      global: { headers: { Authorization: `Bearer ${bearer}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData } = await bearerClient.auth.getUser(bearer);
    if (userData.user) {
      supabase = bearerClient as unknown as FilmViewClient;
      user = userData.user;
    }
  }

  if (!supabase) {
    const cookieClient = await createCookieClient();
    const {
      data: { user: cookieUser },
    } = await cookieClient.auth.getUser();
    supabase = cookieClient as unknown as FilmViewClient;
    user = cookieUser;
  }

  // Signed in but never joined: no Voyageur stamp (don't burn anonymous counter either).
  if (user && !(await isMemberUser(supabase as MembershipClient, user.id))) {
    return NextResponse.json({
      viewer_number: null,
      recorded: false,
      user_id: user.id,
      film_version: 1,
      film_version_id: null,
      referred_by_user_id: null,
      member_number: null,
      signed_in: true,
      bureaux_required: true,
    });
  }

  const { data, error } = await supabase.rpc('record_film_view', rpcArgs);

  if (error) {
    console.error('POST /api/film-view failed:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') {
    return NextResponse.json({ error: 'No result' }, { status: 500 });
  }

  const memberNumber = user
    ? await shareViaMemberNumberForUser(supabase as MembershipClient, user.id)
    : null;

  if ((row as { recorded?: unknown }).recorded) {
    markSeen(viewKey, SIX_HOURS);
  }

  return NextResponse.json(
    mapResult(row as Record<string, unknown>, Boolean(user), memberNumber)
  );
}
