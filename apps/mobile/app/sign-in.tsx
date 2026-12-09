import { useEffect, useState } from 'react';
import { StyleSheet, View, type KeyboardTypeOptions } from 'react-native';
import { Text, TextInput } from '../src/components/Text';
import { Button } from '../src/components/Button';
import { Sheet } from '../src/components/Sheet';
import { useTheme } from '../src/design/useTheme';
import { L, z } from '../src/design/scale';
import { authRedirectUrl } from '../src/lib/authLink';
import {
  RESEND_WAIT_SECONDS,
  explainSignInError,
  isThrottled,
  secondsUntilResend,
  waitSecondsIn,
} from '../src/lib/signInLink';
import { isNotInvited, isSupabaseConfigured, sendSignInLink, verifySignInCode } from '../src/lib/supabase';
import { CODE_IN_EMAIL, codeIsComplete, codeTypeFor, explainCodeFailure, normaliseCode } from '../src/lib/signInCode';
import { openAccount } from '../src/lib/plan';
import { useSession } from '../src/lib/useSession';
import { checkConfirmedElsewhere } from '../src/lib/confirmElsewhere';
import { goSignedIn } from '../src/lib/useConfirmWatch';
import { prepareSeatMove } from '../src/lib/identity';

/**
 * SIGN IN, AND OPENING AN ACCOUNT — one sheet, three steps (owner, 30
 * November: "users see only the texts necessary and never get confused about
 * what to do"). `docs/screens.md` § *Sign-in, 30 November* has every case.
 *
 *   email    the address, and "Email me a link". An address with an account
 *            gets a sign-in link.
 *   new      an address with no account: "Create an account", with an
 *            optional promo code. Anybody may open one and starts on Free; a
 *            promo code makes it Full (owner, 30 November — this replaced a
 *            sheet whose only way on was a code nobody without one could get).
 *            The address is shown back, so a typo is seen here and not after
 *            an email to nowhere.
 *   sent     "Check your email", and the one thing to do: open it on this
 *            phone. "Send another link" repeats whichever of the two it was.
 *
 * A phone part-way into an account — it asked, and the link has not been
 * opened (`Who.pendingEmail`) — opens straight on `sent` for that address, so
 * coming back here finishes the account rather than starting it again.
 *
 * WHAT IS NOT HERE ANY MORE, and why:
 *   - The redirect address and the dashboard path under it (B86) — developer
 *     text on every phone. It is shown in development builds only;
 *     `pokerclub://auth-callback` was checked on the live project on 29
 *     November (`docs/testflight.md`).
 *   - "IF THE BUTTON DOES NOTHING" (B88). A paragraph about pasting the
 *     email's text into a browser, read by everybody to help almost nobody.
 *   - Supabase's own sentences. Every failure is `explainSignInError`'s.
 * B66, B86 and B88 in `docs/bugs.md` are the history of each.
 */
export default function SignIn() {
  const t = useTheme();
  const { who } = useSession();
  const pending = who.kind === 'anonymous' ? who.pendingEmail : null;

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'new' | 'sent'>('email');
  /* Which email "Send another link" repeats: a sign-in link, or the account's confirmation. */
  const [via, setVia] = useState<'link' | 'account'>('link');
  /*
   * When another email may be asked for, and how long that wait was — two
   * numbers, because our 60-second floor and the server's 429 disagree and the
   * server's is the true one.
   */
  const [cooldown, setCooldown] = useState<{ from: number; seconds: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* The code from the email — only drawn under CODE_IN_EMAIL (`signInCode.ts`). */
  const [otp, setOtp] = useState('');
  const [checking, setChecking] = useState(false);

  /* Part-way into an account: open on the step that finishes it. */
  useEffect(() => {
    if (pending === null) return;
    setEmail(pending);
    setVia('account');
    setStage('sent');
  }, [pending]);

  /*
   * B118: while this sheet waits on a new account's confirmation, ask the
   * server every few seconds whether it has happened. The link may have been
   * opened in a browser that never hands the session back; this finds it
   * anyway, and lands where a working link lands. Only for an account being
   * opened — a returning account's link has nothing on this phone to become.
   */
  useEffect(() => {
    if (stage !== 'sent' || via !== 'account') return;
    let alive = true;
    const id = setInterval(() => {
      /* Moving on is useConfirmWatch's, on the refresh this causes (B120). */
      void checkConfirmedElsewhere().then((moved) => {
        if (moved && alive) clearInterval(id);
      });
    }, CONFIRM_POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [stage, via]);

  const typed = email.trim();
  const emailOk = /\S+@\S+\.\S+/.test(typed);
  const redirect = isSupabaseConfigured ? authRedirectUrl() : '';
  const wait = useCountdown(cooldown);
  const cooling = wait > 0;

  /* One wrapper for every send: the busy flag, the error in our words, and a throttle that starts the clock. */
  async function attempt(run: () => Promise<void | 'sent' | 'signed-in'>, then: () => void) {
    setError(null);
    setBusy(true);
    try {
      /* B119: the account turned out to be confirmed already — nothing was sent, and nothing needs to be. */
      if ((await run()) === 'signed-in') return; /* useConfirmWatch moves on (B120). */
      setCooldown({ from: Date.now(), seconds: RESEND_WAIT_SECONDS });
      then();
    } catch (e) {
      if (stage === 'email' && isNotInvited(e)) {
        /* Not an error: there is no account for this address yet. */
        setStage('new');
      } else {
        setError(explainSignInError(e));
        if (isThrottled(e)) {
          const said = waitSecondsIn(e instanceof Error ? e.message : String(e));
          setCooldown({ from: Date.now(), seconds: said ?? RESEND_WAIT_SECONDS });
        }
      }
    } finally {
      setBusy(false);
    }
  }

  /* B127: a ticket first, while this phone can still prove it is its anonymous
     key — so a seat claimed signed out follows it into the account. */
  const sendLink = () =>
    attempt(
      async () => {
        await prepareSeatMove();
        await sendSignInLink(typed, redirect);
      },
      () => {
        setVia('link');
        setStage('sent');
      },
    );
  const create = () =>
    attempt(
      () => openAccount(typed, code, redirect),
      () => {
        setVia('account');
        setStage('sent');
      },
    );
  const sendAgain = () =>
    attempt(
      /* The code goes again too: if spending it failed after the mail went out, this is the retry (B121). */
      () => (via === 'account' ? openAccount(typed, code, redirect) : sendSignInLink(typed, redirect)),
      () => undefined,
    );

  /*
   * The second way in (incident 7 December, step 3). The session arrives
   * through onAuthStateChange like a link's; from here it goes where a working
   * link goes.
   */
  async function signInWithCode() {
    setError(null);
    setChecking(true);
    try {
      await verifySignInCode(typed, normaliseCode(otp), codeTypeFor(via));
      goSignedIn();
    } catch (e) {
      setError(explainCodeFailure(e));
    } finally {
      setChecking(false);
    }
  }

  const differentEmail = () => {
    setOtp('');
    /* The cooldown stays: the server's limit is per project, not per address. */
    setStage('email');
    setCode('');
    setError(null);
  };

  if (!isSupabaseConfigured) {
    return (
      <Sheet title="Sign in">
        <View style={styles.page}>
          <Text style={[styles.lede, { color: t.muted }]}>This version of the app has no server to sign in to.</Text>
        </View>
      </Sheet>
    );
  }

  if (stage === 'sent') {
    return (
      <Sheet
        title="Check your email"
        bar={[
          {
            label: busy ? 'Sending…' : cooling ? `Send another link in ${wait}s` : 'Send another link',
            onPress: () => void sendAgain(),
            disabled: cooling || busy,
          },
        ]}
      >
        <View style={styles.page}>
          <Text style={[styles.lede, { color: t.text }]}>We sent a link to {typed}.</Text>
          {CODE_IN_EMAIL ? (
            <>
              {/* Copy pending the owner's sign-off — `docs/incident-2026-12-07-sign-in.md`. */}
              <Text style={[styles.note, { color: t.muted }]}>Open it on this phone, or type the code from it here.</Text>
              <View>
                <Text style={[styles.fieldLabel, { color: t.muted }]}>Code from the email</Text>
                <Input
                  value={otp}
                  onChangeText={(v) => setOtp(normaliseCode(v))}
                  placeholder=""
                  keyboardType="number-pad"
                  oneTimeCode
                  accessibilityLabel="Code from the email"
                />
              </View>
              <Button
                label={checking ? 'Signing in…' : 'Sign in'}
                variant="primary"
                disabled={!codeIsComplete(otp) || checking || busy}
                onPress={() => void signInWithCode()}
              />
            </>
          ) : (
            <Text style={[styles.note, { color: t.muted }]}>Open it on this phone.</Text>
          )}
          <Button label="Use a different email" variant="secondary" onPress={differentEmail} />
          {error !== null && <Text style={[styles.note, { color: t.red }]}>{error}</Text>}
          <RedirectNote url={redirect} />
        </View>
      </Sheet>
    );
  }

  if (stage === 'new') {
    return (
      <Sheet
        title="Create an account"
        bar={[
          {
            label: busy ? 'Creating…' : cooling ? `Create account in ${wait}s` : 'Create account',
            onPress: () => void create(),
            disabled: busy || cooling,
          },
        ]}
      >
        <View style={styles.page}>
          <Text style={[styles.lede, { color: t.text }]}>There’s no account for {typed} yet.</Text>
          <View>
            <Text style={[styles.fieldLabel, { color: t.muted }]}>Promo code (optional)</Text>
            <Input value={code} onChangeText={setCode} placeholder="" accessibilityLabel="Promo code" autoCapitalize="characters" />
          </View>
          {error !== null && <Text style={[styles.note, { color: t.red }]}>{error}</Text>}
          <Text style={[styles.note, { color: t.muted }]}>A promo code gives you Full. Without one you start on Free.</Text>
          <Button label="Use a different email" variant="secondary" onPress={differentEmail} />
          <RedirectNote url={redirect} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Sign in"
      bar={[
        {
          label: busy ? 'Sending…' : cooling ? `Email me a link in ${wait}s` : 'Email me a link',
          onPress: () => void sendLink(),
          disabled: !emailOk || busy || cooling,
        },
      ]}
    >
      <View style={styles.page}>
        <View>
          <Text style={[styles.fieldLabel, { color: t.muted }]}>Email</Text>
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoFocus
            accessibilityLabel="Email"
          />
        </View>
        <Text style={[styles.note, { color: t.muted }]}>We’ll email you a link. No password.</Text>
        {error !== null && <Text style={[styles.note, { color: t.red }]}>{error}</Text>}
        <RedirectNote url={redirect} />
      </View>
    </Sheet>
  );
}

/** How often *Check your email* asks whether a new account was confirmed elsewhere — B118. */
const CONFIRM_POLL_MS = 5000;

/**
 * The kit's `.fi`: outlined, never filled — 48 tall, 12 corners, a 1.5 outline
 * that turns to a 2 in the text colour on focus. Local to this sheet rather
 * than `Field`, which other screens still draw in the old look.
 */
function Input({
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoFocus,
  accessibilityLabel,
  autoCapitalize = 'none',
  oneTimeCode = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  autoFocus?: boolean;
  accessibilityLabel: string;
  autoCapitalize?: 'none' | 'characters';
  /* iOS offers the code from Mail above the keyboard; Android's autofill likewise. */
  oneTimeCode?: boolean;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={t.dim}
      keyboardType={keyboardType}
      autoFocus={autoFocus}
      autoCapitalize={autoCapitalize}
      autoCorrect={false}
      textContentType={oneTimeCode ? 'oneTimeCode' : undefined}
      autoComplete={oneTimeCode ? 'one-time-code' : undefined}
      accessibilityLabel={accessibilityLabel}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.input,
        { color: t.text, backgroundColor: t.surface, borderColor: focused ? t.text : t.outline },
        focused && styles.focused,
      ]}
    />
  );
}


/**
 * Seconds left before another email may be asked for, ticking.
 *
 * A second a tick and only while there is something to count: the interval is
 * cleared the moment it reaches zero, so a sheet left open on this stage is not
 * a timer running behind a night.
 */
function useCountdown(cooldown: { from: number; seconds: number } | null): number {
  const from = cooldown?.from ?? null;
  const seconds = cooldown?.seconds ?? RESEND_WAIT_SECONDS;
  const [left, setLeft] = useState(() => secondsUntilResend(from, Date.now(), seconds));

  /*
   * Depends on the two numbers rather than on the object: a render that builds
   * an equal `{ from, seconds }` would otherwise restart the interval every
   * second, which is a timer resetting the timer.
   */
  useEffect(() => {
    setLeft(secondsUntilResend(from, Date.now(), seconds));
    if (from === null) return;
    const id = setInterval(() => {
      const now = secondsUntilResend(from, Date.now(), seconds);
      setLeft(now);
      if (now === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [from, seconds]);

  return left;
}

/**
 * The exact address the email will send you back to.
 *
 * Worth printing, because the one way this flow fails silently is a redirect
 * that is not on Supabase's allow-list: the link then falls back to the
 * project's Site URL — localhost:3000 by default — and the phone shows a page
 * it cannot reach. In Expo Go this address contains the dev server's IP and
 * PORT, so it changes whenever either does, which is exactly the sort of thing
 * you want to be able to read off the screen rather than guess at.
 *
 * ON EVERY BUILD — B86, UNTIL 30 NOVEMBER: development builds only now, see the
 * head of this file. B86 had said `__DEV__` before, and argued for it: *"A real build
 * uses pokerclub://auth-callback, which is fixed."* Fixed is not known. An
 * address that never changes and has never been pasted into the allow-list
 * fails exactly as silently as one that changes every morning, and the build
 * this app actually reaches a phone on — a published update in Expo Go — has
 * neither property: its redirect is a `u.expo.dev` URL nobody reconstructs from
 * memory. So the line was on screen only where the address was already in the
 * terminal behind you, and off everywhere it was the answer.
 *
 * IT CARRIES MORE NOW THAT THE CODE HAS GONE. While there was a six-digit
 * field on the second stage, a redirect missing from the allow-list cost a host
 * the nicer flow and no more. With the link as the only way in, this line is
 * the whole diagnosis of the one failure that reports itself as success.
 *
 * It is not a secret. The same string travels to the host by email, as the
 * `redirect_to=` parameter of the link — which is where
 * `docs/email-templates/README.md` says to read it when this fails.
 *
 * `url === ''` is still a reason to say nothing: that is a build with no server
 * configured at all, where there is no allow-list to be on.
 */
function RedirectNote({ url }: { url: string }) {
  const t = useTheme();
  /* Development builds only since 30 November — see the head of this file. */
  if (url === '' || !__DEV__) return null;
  return (
    <View style={styles.redirect}>
      <Text style={[styles.noteLabel, { color: t.muted }]}>Redirects to</Text>
      <Text style={[styles.noteUrl, { color: t.muted }]} selectable>
        {url}
      </Text>
      <Text style={[styles.noteLabel, { color: t.muted }]}>
        This must appear in Supabase → Authentication → URL Configuration → Redirect URLs.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  /* Sheet content, as on every converted sheet: 20 in from the edges, 12 between. */
  page: { paddingHorizontal: z(20), gap: z(12) },
  /* The kit's `para()`: 15 at 1.45, in the text colour. */
  lede: { fontSize: z(15), fontWeight: '400', lineHeight: z(21.75) },
  /* The kit's `note()`: 13 at 1.45, muted. */
  note: { fontSize: z(13), fontWeight: '400', lineHeight: z(18.85) },
  /* The kit's `.fl`: the field's own label, sentence case, above it. */
  fieldLabel: { fontSize: z(12.5), fontWeight: '600', marginBottom: z(6), marginLeft: z(2) },
  input: {
    minHeight: z(48),
    fontSize: z(16),
    fontWeight: '600',
    borderWidth: 1.5,
    borderRadius: L.fieldRadius,
    paddingHorizontal: z(14),
    paddingVertical: z(12),
  },
  focused: { borderWidth: 2, paddingHorizontal: z(13.5) },
  aside: { gap: z(6), marginTop: z(4) },
  redirect: { gap: z(5), marginTop: z(4) },
  noteLabel: { fontSize: z(12), fontWeight: '400', lineHeight: z(16.8) },
  noteUrl: { fontSize: z(12), fontWeight: '600', lineHeight: z(16.8) },
});
