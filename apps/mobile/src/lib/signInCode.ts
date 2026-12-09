/**
 * THE CODE IN THE EMAIL — back beside the link, 8 December.
 *
 * WHY IT IS BACK. On 7 December a friend could not get into the app to run the
 * game (`docs/incident-2026-12-07-sign-in.md`): the mail went to spam, the link
 * was opened in a browser that never handed the session to the app, and the
 * table went back to paper. A link has to be agreed on by the sanitiser, the
 * mail client, the redirect allow-list and the phone's idea of who owns
 * `pokerclub://` — and three of them refuse silently. A code agrees with
 * nobody: it is read in any mail app, a spam folder included, and typed on the
 * sheet the person is already looking at.
 *
 * WHY IT WENT, AND WHY THAT REASON IS GONE. Until 20 September the sheet asked
 * for six digits the mail never carried (B88): `{{ .Token }}` reaches the mail
 * only through a template edited in the dashboard, and that box is read-only
 * without custom SMTP. SMTP is on now (Resend, `pokercashapp.com`).
 *
 * BUT THE B88 RULE STILL HOLDS: the field is only honest once the templates in
 * the dashboard carry the code. Nothing in this repository can see that box. So
 * the field is behind `CODE_IN_EMAIL`, and that switch is flipped by a person
 * who has pasted BOTH templates and received a real mail with the digits in it:
 *
 *   Magic Link            → docs/email-templates/magic-link.html
 *   Change Email Address  → docs/email-templates/change-email.html
 *
 * `authLink.test.ts` holds the join: the field draws only under the switch, and
 * both templates carry the token.
 *
 * No network in here, on purpose — `signInCode.test.ts` is the test.
 */

/**
 * Whether the mail this project sends carries a code. ON since 9 December: the
 * owner pasted both templates, set Email OTP Length to 6, and switched it on.
 * Turning it off again is the way back if the digits ever stop arriving (B88).
 */
export const CODE_IN_EMAIL = true;

/**
 * How long a code is: SIX, exactly — owner, 9 December. The project was on 8
 * (Supabase's newer default) and was set to 6 in the dashboard the same day:
 * Authentication → Sign In / Providers → Email → Email OTP Length. If that
 * number ever moves, these move with it, or the field cannot be filled.
 */
export const CODE_MIN = 6;
export const CODE_MAX = 6;

/**
 * What was typed, reduced to what can be sent: digits only, capped.
 *
 * Codes arrive with spaces in them, with a dash a mail client drew, and with
 * the trailing space the iOS keyboard's autofill adds — and `verifyOtp` refuses
 * all three with "Token has expired or is invalid", which sends a person off to
 * ask for an email that will fail the same way.
 */
export function normaliseCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, CODE_MAX);
}

/** Whether there is a whole code to send. */
export function codeIsComplete(raw: string): boolean {
  return normaliseCode(raw).length >= CODE_MIN;
}

/**
 * Which kind of code Supabase issued, from which email the sheet asked for.
 *
 *   link     a returning account's sign-in mail (`signInWithOtp`) → `email`
 *   account  a new account: an address attached to the phone's anonymous
 *            user (`openAccount` → `updateUser`) → `email_change`
 *
 * Getting this wrong is refused with the same "expired or invalid" as a typo,
 * so it is decided here, once, and tested.
 */
export function codeTypeFor(via: 'link' | 'account'): 'email' | 'email_change' {
  return via === 'account' ? 'email_change' : 'email';
}

/**
 * Why the code was refused, in the app's words. The September wording, kept.
 *
 * Supabase reports wrong and expired with one 403 and one sentence, and the
 * cures differ, so the line names both and puts the action first. Asking for a
 * second email retires the first, and a person with two mails open will type
 * the older code — worth the clause it costs.
 */
export function explainCodeFailure(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);

  if (/network request failed|failed to fetch|fetch failed/i.test(raw)) {
    return 'No answer from the server. The code is still good — try it again when there is signal.';
  }

  /* Before the expiry clause: a throttle must not be answered with "send another". */
  if (/rate limit|too many requests|over_request_rate_limit|over_email_send_rate_limit/i.test(raw)) {
    return 'Too many attempts for now. Wait a minute, then try the code again.';
  }

  if (/expired|invalid|not found/i.test(raw)) {
    return 'That code was not accepted. Codes expire, and asking for a second email retires the first — so use the code in the newest email, or send yourself another.';
  }

  return 'Something went wrong. Try the code again, or send yourself another email.';
}
