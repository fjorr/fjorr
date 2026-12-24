/**
 * Intelligence — nominations + bounties (server).
 */

'use server';

import { createClient } from '@/lib/supabase/server';

export type NominationKind = 'true' | 'fiction';

/** Bounty hunt type — `both` accepts either nomination kind. */
export type BountyKind = NominationKind | 'both';

export type NominationStatus =
  | 'received'
  | 'in_review'
  | 'saved_for_later'
  | 'on_slate'
  | 'passed'
  | 'in_production'
  | 'released';

function nominationStatus(raw: unknown): NominationStatus {
  if (raw === 'shortlisted') return 'saved_for_later';
  if (
    raw === 'received' ||
    raw === 'in_review' ||
    raw === 'saved_for_later' ||
    raw === 'on_slate' ||
    raw === 'passed' ||
    raw === 'in_production' ||
    raw === 'released'
  ) {
    return raw;
  }
  return 'received';
}

export type BountyStatus = 'open' | 'claimed' | 'in_production' | 'closed';

export type NominationRow = {
  id: string;
  created_at: string;
  story_details: string;
  kind: NominationKind;
  why_fjorr: string | null;
  setting: string | null;
  proof_or_premise: string | null;
  proof_url: string | null;
  status: NominationStatus;
  status_reason: string | null;
  bounty_id: string | null;
  bounty_title: string | null;
};



const OWN_NOMINATION_LIMIT = 100;

/** Own nominations, newest first. Pass userId to skip a second auth.getUser(). */
export async function getOwnNominations(
  userId?: string
): Promise<NominationRow[]> {
  const supabase = await createClient();
  let uid = userId;
  if (!uid) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    uid = user.id;
  }

  const { data, error } = await supabase
    .from('nominations')
    .select(
      `
      id,
      created_at,
      story_details,
      kind,
      why_fjorr,
      setting,
      proof_or_premise,
      proof_url,
      status,
      status_reason,
      bounty_id,
      bounty:bounty_id ( title )
    `
    )
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .limit(OWN_NOMINATION_LIMIT);

  if (error) {
    console.error('getOwnNominations failed:', error.message);
    return [];
  }

  return (data || []).map((row: any) => {
    const bounty = Array.isArray(row.bounty) ? row.bounty[0] : row.bounty;
    return {
      id: String(row.id),
      created_at: String(row.created_at),
      story_details: String(row.story_details || ''),
      kind: row.kind as NominationKind,
      why_fjorr: row.why_fjorr ? String(row.why_fjorr) : null,
      setting: row.setting ? String(row.setting) : null,
      proof_or_premise: row.proof_or_premise
        ? String(row.proof_or_premise)
        : null,
      proof_url: row.proof_url ? String(row.proof_url) : null,
      status: nominationStatus(row.status),
      status_reason: row.status_reason ? String(row.status_reason) : null,
      bounty_id: row.bounty_id ? String(row.bounty_id) : null,
      bounty_title: bounty?.title ? String(bounty.title) : null,
    };
  });
}
