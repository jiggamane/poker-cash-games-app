import * as Linking from 'expo-linking';
import { isLive } from './inviteState';
import { rememberClaimedSeat } from './identity';
import { supabase } from './supabase';

/*
 * What a code and a refusal MEAN lives in `inviteState.ts` — two pure
 * functions with tests in front of them, out of reach of react-native. They are
 * re-exported here so a screen imports the invite flow from one place.
 */
export { isLive, readClaimFailure, type ClaimFailure } from './inviteState';
import { FRESH_TRIES, type InviteTries } from './inviteState';

/**
 * Invites — the host's side and the player's side of claiming a seat.
 *
 * See `docs/player-identity.md`. The shape: the host issues a ten-character
 * code bound to one member row, and whoever redeems it becomes the person that
 * row already described. Nothing is created; a name that has been in the book
 * for a year simply acquires somebody behind it.
 *
 * THE CODE IS THE PRIMITIVE. Everything here takes and returns a code; the link
 * is a wrapper for the times a link happens to work. That is not tidiness — a
 * link is undeliverable during development (it points at a laptop on somebody's
 * wifi) and unreliable afterwards, whereas ten characters can be read down a
 * phone or written on the back of a receipt.
 *
 * Every check that matters is in the database, not here: who may invite, one
 * use, one live code per seat, the expiry, and one seat per person per book.
 * This file is a thin way of asking.
 */

/** The code, wrapped in a link — for when a link is the convenient channel. */
export function inviteLinkFor(code: string): string {
  return Linking.createURL('/claim', { queryParams: { c: code } });
}

/** Pull a code out of an incoming link, or null if this is some other URL. */
export function parseInviteLink(url: string): string | null {
  const parsed = Linking.parse(url);
  const path = parsed.path?.replace(/^\/+/, '') ?? '';
  if (path !== 'claim') return null;

  const code = parsed.queryParams?.c;
  return typeof code === 'string' && code.length > 0 ? code : null;
}

/**
 * Issue a code for one member row.
 *
 * Re-issuing retires whatever was outstanding, so a seat never has two live
 * codes loose in a group chat at once.
 */
export async function createInvite(playerId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_player_invite', {
    target_player_id: playerId,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function revokeInvite(playerId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_player_invite', {
    target_player_id: playerId,
  });
  if (error) throw new Error(error.message);
}

export interface InvitePreview {
  playerName: string;
  groupName: string;
  /** X2b's "{host} added you as {name}". Null when the host never sat down. */
  hostName: string | null;
}

/**
 * What a code says before it is spent: a name and a group.
 *
 * Deliberately narrow. X2 greets somebody with "Ivo added you as Petr" before
 * they commit to anything, which means reading two strings out of a book they
 * cannot otherwise see — and nothing about the money, which they have not yet
 * been given any right to.
 *
 * Returns null for a code that is unknown, spent, revoked or expired. One
 * answer for all four, so somebody holding a guess learns nothing from which
 * way it fails.
 */
export async function previewInvite(code: string): Promise<InvitePreview | null> {
  /* 0037: a check is counted against somebody, so it needs a session — the
     same anonymous one a claim has always started with. */
  await ensureSomebody();
  const { data, error } = await supabase
    .rpc('preview_player_invite', { code })
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (data === null) return null;

  const row = data as { player_name: string; group_name: string; host_name: string | null };
  return { playerName: row.player_name, groupName: row.group_name, hostName: row.host_name };
}

/**
 * Take the seat.
 *
 * Signs in anonymously first if there is nobody here yet — the same mechanism
 * watchers use. A claim has to belong to somebody, and "somebody" starts as a
 * key on this handset rather than as an account with a password. A real
 * credential can be attached to the very same user later, which is what makes
 * the history portable without asking for anything up front.
 *
 * Returns the player id now behind the reader.
 */
export async function redeemInvite(code: string): Promise<string> {
  await ensureSomebody();

  const { data, error } = await supabase.rpc('redeem_player_invite', { code });
  if (error) throw new Error(error.message);

  /*
   * The one moment this phone can know which of six names is its own. A member
   * reading the roster gets `id, display_name` and not `claimed_by_user_id`, so
   * after this returns there is nothing left to ask. See `identity.ts`.
   */
  const playerId = data as string;
  await rememberClaimedSeat(playerId);
  return playerId;
}

/** Sign in anonymously when nobody is signed in on this phone yet. */
async function ensureSomebody(): Promise<void> {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session === null) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }
}

/**
 * Where this phone stands against 0037's four tries.
 *
 * Asked only of a session that exists: a phone nobody has signed in on has
 * checked nothing, so it has all four, and it is not signed in just to ask.
 */
export async function inviteTries(): Promise<InviteTries> {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session === null) return FRESH_TRIES;
  const { data, error } = await supabase.rpc('my_invite_tries').maybeSingle();
  if (error) throw new Error(error.message);
  if (data === null) return FRESH_TRIES;
  const row = data as { tries_left: number; locked_until: string | null };
  return {
    triesLeft: row.tries_left,
    lockedUntil: row.locked_until === null ? null : new Date(row.locked_until),
  };
}

/** Whether a seat already has somebody behind it, and any live code for it. */
export interface SeatStatus {
  playerId: string;
  claimed: boolean;
  liveCode: string | null;
}

/**
 * The roster, from the server's point of view.
 *
 * The host's screen needs three states per name — nobody invited, invited and
 * waiting, already claimed — and only the server knows the last two.
 */
export async function seatStatuses(playerIds: readonly string[]): Promise<SeatStatus[]> {
  if (playerIds.length === 0) return [];

  const { data: players, error } = await supabase
    .from('player')
    .select('id, claimed_by_user_id')
    .in('id', [...playerIds]);
  if (error) throw new Error(error.message);

  const { data: invites, error: inviteError } = await supabase
    .from('player_invite')
    .select('player_id, code, expires_at')
    .in('player_id', [...playerIds])
    .is('claimed_at', null)
    .is('revoked_at', null);
  if (inviteError) throw new Error(inviteError.message);

  const live = new Map(
    (invites ?? [])
      .filter((i) => isLive(i.expires_at as string | null))
      .map((i) => [i.player_id as string, i.code as string]),
  );

  return (players ?? []).map((p) => ({
    playerId: p.id as string,
    claimed: p.claimed_by_user_id !== null,
    liveCode: live.get(p.id as string) ?? null,
  }));
}
