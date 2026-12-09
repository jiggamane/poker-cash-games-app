import { supabase } from './supabase';
import { confirmedOnServer } from './confirmElsewhere';
import { CODE_OPENS_NOTHING, tierName, type Plan } from './planWords';

export { planLine, isNoPlanForGroup, CODE_OPENS_NOTHING, type Plan } from './planWords';

/**
 * The account's plan, and the one way a new person gets one on this phone.
 *
 * `0018_accounts.sql` is the whole of the rule and this file is only its
 * client: a group can be started by an account whose plan is not `free`, and
 * the plan is whatever `my_plan()` says — a founder row, a comp given by hand,
 * a promo code, later a store purchase. The app never decides it and never asks
 * a store. `docs/accounts-roadmap.md` is why.
 */


export async function myPlan(): Promise<Plan> {
  const { data, error } = await supabase.rpc('my_plan');
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as
    | { plan: string; source: Plan['source']; ends_at: string | null }
    | undefined;
  return {
    plan: tierName(row?.plan),
    source: row?.source ?? null,
    endsAt: row?.ends_at ?? null,
  };
}

/**
 * A new person, a code, and an email — one account at the end of it.
 *
 * THE ORDER IS THE POINT.
 *
 *   1. Ask whether the code opens anything. A typo costs a retype, not an
 *      email and a half-made account.
 *   2. Make sure the phone holds an account to put it on: the anonymous one it
 *      already has (a member who claimed a seat keeps every seat — the user id
 *      does not change), or a new anonymous one.
 *   3. Attach the email. Supabase mails a confirmation link to it, and the
 *      link lands on `/auth-callback` like any sign-in link. Until it is
 *      opened the account is still anonymous, and the database still refuses
 *      it a book.
 *   4. Spend the code. Last, so that a refused email (already registered, a
 *      throttle) leaves the code for the next try.
 *
 * A phone already signed in with an email never comes here: `sign-in.tsx` is
 * only reachable while nobody is.
 */
export async function startWithCode(email: string, code: string, redirectTo: string): Promise<void> {
  const { data: opens, error: askError } = await supabase.rpc('promo_code_opens', { code });
  if (askError) throw askError;
  if (opens !== true) throw new Error(CODE_OPENS_NOTHING);

  const { data: existing } = await supabase.auth.getSession();
  if (existing.session === null) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }

  const { error: emailError } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: redirectTo },
  );
  if (emailError) throw emailError;

  const { error: redeemError } = await supabase.rpc('redeem_promo_code', { code });
  if (redeemError) throw redeemError;
}

/**
 * Only the email again — the code is already on the account by now, and
 * spending it a second time would be refused.
 */
export async function resendConfirmation(email: string, redirectTo: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectTo });
  if (error) throw error;
}


/**
 * OPEN AN ACCOUNT — owner, 30 November: anybody may, with an email alone, and
 * starts on Free; a promo code makes it Full. Replaces `startWithCode` as what
 * the sign-in sheet calls.
 *
 * The account is the one this phone already holds when it holds one — the
 * anonymous key from a claimed seat or a watch link — so a member keeps every
 * seat they claimed: the email is attached to it, and Supabase mails a link to
 * confirm. Until that link is opened the phone is still anonymous with a
 * pending address (`Who.pendingEmail`), and calling this again just sends the
 * link again.
 *
 * The code is checked before anything is made, so a typo costs a retype. It is
 * spent last, and a code already on this account is not an error here: that is
 * a person sending the link a second time.
 */
export async function openAccount(
  email: string,
  code: string | null,
  redirectTo: string,
): Promise<'sent' | 'signed-in'> {
  const promo = code === null || code.trim() === '' ? null : code.trim();
  /* The same person asking for the link again: this phone already asked to
     become `email` and has not confirmed it yet. */
  const { data: before } = await supabase.auth.getSession();
  const again =
    before.session?.user.is_anonymous === true &&
    (before.session.user.new_email ?? '').toLowerCase() === email.trim().toLowerCase();

  /*
   * B119 — ALREADY CONFIRMED, SO THERE IS NOTHING TO SEND. The phone's cached
   * session can say "anonymous, waiting on this address" long after the link
   * was opened in a browser that never handed the session back (B118). Asking
   * Supabase to attach an address the user already has is a no-op that answers
   * 200, so the sheet said *sent* and no mail ever came: 7 December, 14:34.
   * Ask the server first, and when it says the account exists, sign in.
   */
  if (again) {
    const { data: now } = await supabase.auth.getUser();
    if (confirmedOnServer(now.user, email)) {
      const { error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) throw refreshError;
      /* A code typed on this ask still belongs to the account (B121). */
      if (promo !== null) await spendOnce(promo);
      return 'signed-in';
    }
  }

  /*
   * B121: asked on a repeat too. It used to be skipped when `again`, and the
   * refusal swallowed below, so a typo on the second ask left a person on Free
   * believing they had Full, with nothing said. A code this account already
   * spent is the one thing that may pass, and `spendOnce` knows it.
   */
  if (promo !== null && !(again && (await planCameFromCode()))) {
    const { data: opens, error: askError } = await supabase.rpc('promo_code_opens', { code: promo });
    if (askError) throw askError;
    if (opens !== true) throw new Error(CODE_OPENS_NOTHING);
  }

  if (before.session === null) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }

  const { error: emailError } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: redirectTo });
  if (emailError) throw emailError;

  if (promo !== null) await spendOnce(promo);
  return 'sent';
}

/**
 * Spend the code, where spending it a second time on the same account is not
 * a failure: that is a person sending the link again (B121).
 *
 * The server says "already been used on this account" for that — unless the
 * code's last use was this account's own, when it says "does not open
 * anything" first (`0018`, `redeem_promo_code` checks the limit before the
 * account). So that refusal passes only when this account's plan already
 * came from a code; otherwise it is the typo it says it is.
 */
async function spendOnce(promo: string): Promise<void> {
  try {
    await redeemPromoCode(promo);
  } catch (e) {
    /* PostgREST errors are not always `Error`s: read the message either way. */
    const raw = String((e as { message?: unknown } | null)?.message ?? e);
    if (/already been used on this account/i.test(raw)) return;
    if (/does not open anything/i.test(raw) && (await planCameFromCode())) return;
    throw e;
  }
}

/** Whether a promo code is already what this account's plan rests on. */
async function planCameFromCode(): Promise<boolean> {
  try {
    const plan = await myPlan();
    return plan.source === 'promo' && plan.plan !== 'free';
  } catch {
    return false;
  }
}

/**
 * Spend a promo code on the account signed in — Your plan's "Have a promo
 * code?" (owner, 30 November), for a person who already has an account and
 * so never sees the field on the sign-in sheet.
 */
export async function redeemPromoCode(code: string): Promise<void> {
  const { error } = await supabase.rpc('redeem_promo_code', { code: code.trim() });
  if (error) throw error;
}
