import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './supabaseConfig';

/**
 * The Supabase client.
 *
 * Only the ANON key ever appears in the app. It is designed to be public — the
 * row-level security policies in supabase/migrations are what actually protect
 * the data, not the secrecy of this key. The service_role key must never come
 * near this file; it bypasses every policy and belongs only in edge functions.
 * `supabaseConfig` refuses to start with one, rather than trusting that.
 */

/** False until the project is configured, so the app can say so plainly. */
export const isSupabaseConfigured = config.problem === null;

export { config as supabaseConfig };

export const supabase: SupabaseClient = createClient(
  config.url ?? 'https://unconfigured.supabase.co',
  config.key ?? 'unconfigured',
  {
    auth: {
      // The host stays signed in between nights.
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      // There is no browser URL to read a session back from.
      detectSessionInUrl: false,
    },
    global: { fetch: refuseWhenUnconfigured },
  },
);

/**
 * A misconfigured build must not be allowed to ask.
 *
 * `unconfigured.supabase.co` is not a dead address — supabase.co answers on
 * every subdomain — so without this the placeholders above reach a real gateway,
 * which refuses the placeholder key and answers "Invalid API key". That message
 * then surfaces on whichever screen happened to make the call, and it describes
 * neither the cause (there is no project in this build) nor the cure (a line in
 * a file). One check here means every screen in the app reports the real fault
 * instead, without any of them knowing about it.
 */
function refuseWhenUnconfigured(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (config.problem !== null) {
    return Promise.reject(new Error(config.complaint ?? 'This build has no Supabase project.'));
  }
  return fetch(input, init);
}

/**
 * What went wrong, said to a host rather than to a developer.
 *
 * The server's own wording is kept for anything this does not recognise — a
 * message we cannot improve on is better than a message we have flattened into
 * "something went wrong". These four are the ones worth rewriting because each
 * one is reported in language about the protocol and fixed in language about
 * the app.
 */
export function explainServerError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);

  if (/invalid api key/i.test(raw)) {
    return `The server refused this build’s key${
      config.ref === null ? '' : ` for project ${config.ref}`
    }. Settings → Connection says which key it is and what to replace it with.`;
  }

  if (/jwt expired|token is expired|invalid claim|bad_jwt/i.test(raw)) {
    return 'This sign-in has expired. Settings → Connection will clear it, then sign in again.';
  }

  if (isNoAnswer(raw)) {
    return 'No answer from the server. The night keeps recording on this phone and sends when there is signal.';
  }

  if (/anonymous sign-ins are disabled/i.test(raw)) {
    return 'This project has anonymous sign-ins turned off, and a code cannot be spent without one. Authentication → Sign In / Providers → Anonymous sign-ins.';
  }

  return raw;
}

/**
 * Drop the sign-in this phone is holding, without asking the server first.
 *
 * The case that needs it is precisely the case where the server will not
 * answer: a token it no longer accepts. An ordinary `signOut()` posts to
 * /logout, is refused, and leaves the bad token in place — so the one action
 * that could rescue the app fails for the same reason the app is stuck.
 */
export async function forgetSignIn(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}

/**
 * Email the host a sign-in link.
 *
 * redirectTo comes from authRedirectUrl(), which returns whatever suits how the
 * app is running — an exp:// dev URL inside Expo Go, pokerclub:// in a build.
 * Hardcoding either one breaks the other.
 *
 * shouldCreateUser is FALSE: an address with no account gets no email, and the
 * sign-in sheet offers a code instead (`plan.ts`, `startWithCode`).
 *
 * IT IS NOT THE GATE, and this comment said it was until 0018. It is a word in
 * a client, and anybody holding the public key can send the request without
 * it — the project has signups on, because anonymous sign-in needs them. What
 * actually decides who may start a group is the plan, in Postgres:
 * `book_insert_needs_plan`. This only keeps the sheet from making accounts
 * nobody asked for. See docs/accounts-roadmap.md, Stage 1.
 */
export async function sendSignInLink(email: string, redirectTo: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
  });
  if (error) throw error;
}

/**
 * True when nothing came back at all — no signal, or a network that blocks it.
 *
 * A sibling of `isNotInvited`, and here for the same reason: the regex is
 * already the third clause of `explainServerError` above, and a screen that
 * needs to tell "the server said no" from "the server said nothing" should ask
 * this rather than carry its own copy of it. `claim.tsx` is the caller — the
 * sentence that fits a failed sync ("the night keeps recording on this phone")
 * is nonsense on a screen with no night behind it, so it says its own thing and
 * asks here whether that is the case it is in.
 */
export function isNoAnswer(e: unknown): boolean {
  const raw = e instanceof Error ? e.message : String(e);
  return /network request failed|failed to fetch|fetch failed/i.test(raw);
}

/**
 * True when Supabase refused because this address has not been invited.
 *
 * It reports that as a 422 with `otp_disabled`, whose default message —
 * "Signups not allowed for otp" — reads like a broken build rather than a door
 * that is simply shut, so the sign-in screen says it in its own words.
 */
export function isNotInvited(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { code?: string; message?: string };
  return e.code === 'otp_disabled' || /signups not allowed/i.test(e.message ?? '');
}

/*
 * THERE IS NO `verifySignInCode` HERE ANY MORE, and this note is what stops it
 * coming back by accident.
 *
 * It exchanged six digits for a session, and it was only ever reachable once
 * the project had custom SMTP and its email template had been replaced by hand
 * with one carrying `{{ .Token }}`. Neither has been done, so Supabase's stock
 * magic-link mail — a link and nothing else — is what this project actually
 * sends, and the field that called this asked a host to type digits that were
 * not in the email in front of them. `sign-in.tsx` has the whole argument.
 *
 * `signInWithOtp` above still has `Otp` in its name; that is Supabase's word
 * for the whole email sign-in and not a code. What it sends is the link.
 */

/*
 * THIS PHONE ONLY (30 November). supabase-js signs out `global` by default,
 * which revoked the account's sign-in on every other phone too — a host signing
 * out of a friend's phone was signed out of their own. Nobody reading "Sign
 * out" in Settings expects that.
 */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

/**
 * Turn a share link into read access to one night.
 *
 * Three steps, and the order matters:
 *
 *   1. A watcher with no session gets an ANONYMOUS one. It is a real Supabase
 *      user and a real JWT — no email, no password, nothing to remember — and
 *      it exists only to be something the grant can be attached to. A watcher
 *      who already has a session (a host looking at someone else's game) keeps
 *      the one they have.
 *   2. redeem_share_token records the grant, and is the only thing in the
 *      system that can. The token never goes anywhere near a table the app
 *      writes to directly.
 *   3. The session is refreshed, because the grant only reaches this device as
 *      a claim inside a NEWLY ISSUED token. Skip this and everything reads as
 *      empty until the token happens to refresh on its own — which looks
 *      exactly like a broken policy and is the one failure mode of this design
 *      worth naming out loud.
 */
export async function redeemShareToken(token: string): Promise<string> {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session === null) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }

  const { data, error } = await supabase.rpc('redeem_share_token', { token });
  if (error) throw error;

  const { error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) throw refreshError;

  return data as string;
}

/**
 * The night this device last opened a link to.
 *
 * Deliberately a note to ourselves rather than a permission: it says which
 * night to try, and the database says whether that is allowed. If the host
 * revokes the link, this value stays and the query behind it returns nothing —
 * which is exactly what the watcher should see. Reading permission off the
 * device would mean the app deciding what it is allowed to read, which is the
 * one thing this design refuses to do.
 */
const WATCHING_KEY = 'poker-club.watching';

export async function rememberWatching(sessionId: string): Promise<void> {
  await AsyncStorage.setItem(WATCHING_KEY, sessionId);
}

export async function watchedSessionId(): Promise<string | null> {
  return AsyncStorage.getItem(WATCHING_KEY);
}

export async function forgetWatching(): Promise<void> {
  await AsyncStorage.removeItem(WATCHING_KEY);
}
