# 7 December: a second host could not get signed in

The owner shared the app with a friend so the friend could run the live game.
Installing went fine. Signing in did not, and the table went back to paper.

This is what the server logs and the auth tables show (project
`eciozeeqywpgqlxqmprl`, read 8 December), followed by the plan.

## What happened, step by step (times UTC)

| Time | What the logs show | What the friend saw |
|---|---|---|
| 14:14:22 | `POST /otp` → **422 `otp_disabled`**: *Signups not allowed for otp*. The address had no account, and `sendSignInLink` passes `shouldCreateUser: false`. | Told to open an account. |
| 14:14:32 | `POST /signup`: an **anonymous** user is made, then `PUT /user {email}`. That is `openAccount()` in `plan.ts`. Supabase sends a **Confirm email change** mail, not a magic-link mail. | *Check your email.* The mail went to **spam** (Yahoo). |
| 14:15:37 | Second `PUT /user`, 65 s later: the resend. It makes a **new** token, so the first mail's link is now dead. | Sent another. |
| 14:16:04 | `GET /verify?type=email_change` from **Safari** → 303, `login_method: implicit`, hook ran. **The account is confirmed** (`email_confirmed_at` 14:16:04, `is_anonymous` false). | Tapped the link. |
| 14:16:04 → | The refresh token that link issued has **never been used** (`auth.refresh_tokens`: `updated_at = created_at`, not revoked). **The session never reached the app.** | The app still showed him signed out, waiting for an email. |
| 14:34:30 | Third `PUT /user` with the **same** address. The server already has that address confirmed, so it changes nothing and **sends nothing** — and answers 200, so the app said *sent*. | *Resent, never arrived.* Gave up. |
| 8 Dec 08:57 | His phone refreshed its old anonymous token. The fresh token belongs to a confirmed, non-anonymous account. | Probably signed in now, without doing anything. |

So the confirmation **worked** within two minutes. Everything after that was the
app not knowing it.

## The problems

1. **The link's session was lost between the browser and the app.** Safari
   followed the redirect to `pokerclub://auth-callback#access_token=…`, and the
   app never installed it. The logs cannot say which of these it was:
   - the mail was opened inside the Yahoo Mail app's own browser, which very
     often refuses a custom-scheme redirect and shows nothing;
   - iOS's *Open in "The Poker Club"?* prompt was dismissed or never seen;
   - he switched back to the app by hand, so the URL was never delivered.
   Whichever it was, **the app has no second way to find out** — it only learns
   about a confirmation through that one URL.
2. **"Send again" can silently send nothing.** Once the address is confirmed on
   the server, the phone's cached session still says *anonymous, pending
   `new_email`*, so `openAccount()` treats the tap as a resend and calls
   `updateUser` with an unchanged address. Supabase does nothing and reports
   success; the app reports *sent*.
3. **Spam.** Resend on `pokercashapp.com` is set up (DKIM and SPF on `send.`
   resolve), but DMARC is `p=none`, the domain is young and has almost no sending
   history, and the mail he got was the **Change email** template — not the
   Magic Link one in `docs/email-templates/`. If that box in the dashboard was
   never edited, he got Supabase's stock *"Confirm the update of your email from
   to …"* (blank old address — this account had none), which reads like
   phishing. Not verified: nobody can see the dashboard from here.
4. **A link is the only way in.** There is no code to type. A code works from a
   spam folder, from an in-app mail browser, from a different device — every
   case above. It was removed on 20 September only because custom SMTP was not
   on (`signInLink.ts`, B88). SMTP is on now, so that reason is gone.
5. **Nothing told anybody.** The failure was in the server's logs and in no
   message to the person holding the phone.

## The plan

### Before the next game night (no code)

- [ ] **Friend opens the app.** Expected: signed in (his token was refreshed
      this morning). If still signed out: kill the app and reopen. Then pass
      the game to him from the Table admin drawer once, at home, as a rehearsal.
- [ ] **Read the Resend dashboard** for the two mails at 14:14 and 14:15 to the
      Yahoo address — delivered, deferred, or bounced. That settles problem 3.
- [ ] **Dashboard → Authentication → Emails → Change Email Address**: check
      whether it is still the stock text. If so, it is fixed in step 4 below.
- [ ] Tell new testers: *check spam, open the mail in Safari or Mail, not in
      the Yahoo/Gmail app.* A stopgap, not the fix.

### Code — in this order, each one alone would have saved the night

**Steps 1 and 2 shipped on 8 December as B118 and B119** (`docs/bugs.md`).
Not yet seen on a phone.

**Step 3 is ON — switched on 9 December on the owner's word** (OTP length 6,
both templates pasted). Not yet published to phones (`npm run publish:go`).
Was: built and switched off. The field, the verify call and both
templates are in; the field draws only once `CODE_IN_EMAIL`
(`apps/mobile/src/lib/signInCode.ts`) is `true`. To turn it on:

1. Paste `docs/email-templates/magic-link.html` into **Magic Link** and
   `change-email.html` into **Change Email Address** (subject: *Your Poker Club
   account*).
2. ~~Check Email OTP Length~~ — done 9 December: it was 8, set to **6**, and the
   field takes exactly 6 (`CODE_MIN`/`CODE_MAX`). Templates pasted the same day.
3. Send yourself one of each (sign in; open an account with a fresh address)
   and read the digits on a phone.
4. Flip the switch, publish.

Strings new on the sheet, taken as signed off with the switch: *Open it on this phone, or type the
code from it here.* · *Code from the email* · *Sign in* / *Signing in…*. The
error lines are September's, kept. `check:ui` renders only the first stage of
`/sign-in`, so the field is under no screen check.

1. **Find a confirmation the link did not deliver.** While `Who` is
   *anonymous with a pending email*, call `supabase.auth.refreshSession()`
   when the app comes to the foreground (`AppState` → `active`) and every
   ~5 s while the *Check your email* stage is on screen. A refreshed token
   for a non-anonymous user means signed in: go where `/auth-callback` goes
   (name, then home). *Last night this signs him in at 14:16, the moment he
   switches back to the app.* Files: `useSession.ts` / `who.ts`,
   `sign-in.tsx`. Test: a unit test on the decision (pending + refreshed user
   not anonymous ⇒ person).
2. **Make "Send again" honest.** Before resending, refresh first (step 1); if
   already confirmed, sign in instead of sending. Resend with
   `supabase.auth.resend({ type: 'email_change', email })` rather than a second
   `updateUser`, so the server actually mails again or says why not. Files:
   `plan.ts` (`openAccount`, `resendConfirmation`), `signInLink.ts`.
3. **Bring back the six-digit code**, as a second way in beside the link, on
   both mails. `{{ .Token }}` in the **Magic Link** and **Change Email
   Address** templates; a code field on *Check your email* that calls
   `verifyOtp({ email, token, type: 'email_change' })` for a new account and
   `type: 'email'` for a returning one. The B88 rule holds: **the template goes
   live in the dashboard first, the field ships second**, and someone receives
   a real mail with digits in it before the field merges. Copy for the field
   is not written — needs a string from the owner/design, not invented.
4. **Templates in the repo and in the dashboard**: add
   `docs/email-templates/change-email.html` (plain, one link, the code, the
   app's name in the subject, a plain-text part), paste both. Subject that does
   not say *change* — for a new person it is not a change.
5. **Deliverability**: move DMARC to `p=quarantine` with an `rua=` report
   address once Resend shows a week of clean sends; set a sender name
   (*The Poker Club*); keep the mails short and link-light. Send one to a Yahoo,
   a Gmail and an Outlook address and record where each lands.
6. **Say when the link landed nowhere.** On *Check your email*, after ~30 s,
   one line: *Opened the link and nothing happened? Come back here — we'll
   pick it up.* (Copy needs sign-off.) With step 1 that sentence is true.

### Bugs logged

- B118 — confirmation outside the app never noticed (step 1).
- B119 — resend to an already-confirmed address reported *sent* (step 2).

### Open questions for the owner

- Should the code replace the link, or sit beside it? (Recommendation: beside.)
- Is a passwordless email the right door for a *second host on game night* at
  all, or should the admin be able to pass the game to someone who only has a
  claimed seat and confirms the email later?
