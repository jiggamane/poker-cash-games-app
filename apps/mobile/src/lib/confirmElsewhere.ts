import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * A NEW ACCOUNT CONFIRMED SOMEWHERE THE APP COULD NOT SEE — B118.
 *
 * Opening an account attaches an email to the phone's anonymous user, and the
 * confirmation link's only way back into the app is the redirect to
 * `pokerclub://auth-callback#access_token=…`. On 7 December that redirect never
 * arrived: the friend opened the mail, Safari confirmed the account at 14:16,
 * and the tokens it issued were never used — most likely the mail app's own
 * browser refused the custom scheme, or iOS's *Open in…?* prompt was missed.
 * The app went on showing *Check your email* for an account that already
 * existed, and the table went back to paper.
 *
 * The server knows, though. The phone still holds the anonymous user's session,
 * and that is the same user id — so asking the server who this user is now
 * answers the question without the link. This file is that question.
 *
 * It only helps a NEW account. A returning account's magic link signs in a
 * different session in the browser; the phone has nothing that becomes it.
 * That case is the six-digit code's (`docs/incident-2026-12-07-sign-in.md`,
 * step 3).
 */

/**
 * Whether the server's copy of this user is the account the phone asked for.
 *
 * Pure. `wanted` is the address the phone is waiting on — `Who.pendingEmail`,
 * or what was typed on the sheet. Case-insensitive, because Supabase stores
 * what was typed and people type their address both ways.
 */
export function confirmedOnServer(user: Pick<User, 'is_anonymous' | 'email'> | null, wanted: string): boolean {
  if (user === null) return false;
  if (user.is_anonymous === true) return false;
  const want = wanted.trim().toLowerCase();
  return want !== '' && (user.email ?? '').trim().toLowerCase() === want;
}

/**
 * B120: did this auth event turn a phone that was WAITING on an account into
 * that account?
 *
 * The one test every route through a confirmation shares. B118's check caught
 * the case where the app asks; it missed the case where supabase-js asks by
 * itself — `autoRefreshToken` renews the anonymous token at a cold start or
 * near expiry, the renewed user is already a person, and from then on every
 * check that starts with "is this phone anonymous?" says no. So the moment is
 * read off the transition instead, whoever caused it.
 *
 * Pure: the previous session and the next one, nothing else.
 */
export function becamePerson(prev: Session | null, next: Session | null): boolean {
  const waiting = prev?.user.is_anonymous === true && (prev.user.new_email ?? '') !== '';
  return waiting && next !== null && next.user.is_anonymous !== true;
}

/**
 * Ask the server, and when the account is confirmed, take a token that says so.
 *
 * `getUser()` first — it reads the user without rotating anything, so it is
 * cheap to ask every few seconds. Only on a yes is the session refreshed: the
 * token the phone holds still carries `is_anonymous: true`, and the row
 * policies read the token, not the user. The refresh fires
 * `onAuthStateChange`, so `useSession` becomes a person by itself.
 *
 * It does not navigate: the refresh fires `TOKEN_REFRESHED`, and
 * `useConfirmWatch` moves the phone on every such transition (B120), so there
 * is one place that does it whoever caused the refresh.
 *
 * Returns true only when this call moved the phone from waiting to signed in.
 * Any failure — no signal, an expired token — is "not yet", never an error: a
 * check that runs in the background has nobody to tell.
 */
export async function checkConfirmedElsewhere(): Promise<boolean> {
  try {
    const { data: held } = await supabase.auth.getSession();
    const user = held.session?.user;
    if (user?.is_anonymous !== true) return false;
    const wanted = user.new_email ?? '';
    if (wanted === '') return false;

    const { data, error } = await supabase.auth.getUser();
    if (error !== null || !confirmedOnServer(data.user, wanted)) return false;

    const { error: refreshError } = await supabase.auth.refreshSession();
    return refreshError === null;
  } catch {
    return false;
  }
}
