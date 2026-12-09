import { heldFor } from '../src/lib/sync';
import { useEffect, useState } from 'react';
import { myName } from '../src/lib/account';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { StyleSheet, View } from 'react-native';
import { Text } from '../src/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../src/components/Button';
import { useTheme } from '../src/design/useTheme';
import { space, type } from '../src/design/tokens';
import { useSession } from '../src/lib/useSession';

/**
 * Where the sign-in link lands — B66.
 *
 * THIS ROUTE HAD NO SCREEN. `authRedirectUrl()` has asked Supabase to send the
 * host to `/auth-callback` since the day sign-in was built, and nothing in
 * `app/` answered to that name: a link that worked opened the app onto
 * expo-router's *Unmatched Route* page, which is a developer's error screen with
 * the app's own navigation nowhere on it. The session installed correctly
 * underneath it, so the host was signed in and looking at a page that said the
 * opposite — and "the link didn't work" is exactly how that is reported.
 *
 * STANDALONE, NO CHROME, for `/claim`'s reason: it arrives from a link, the
 * reader has not been anywhere in the app, and there is nothing behind it to go
 * back to. No chevron, no grabber, no close.
 *
 * IT DOES NOT INSTALL THE SESSION. `_layout.tsx` does, on every URL the app is
 * opened with, because the link can arrive while the app is cold, backgrounded,
 * or on any screen — and only the shell is guaranteed to be mounted. Doing it
 * here as well would be a second implementation of the same exchange, racing
 * the first. This screen only reports what happened.
 */
export default function AuthCallback() {
  const { who, loading } = useSession();
  /*
   * B91. This screen asked `session !== null` and a watcher always has one:
   * somebody who had opened a share link and then tapped a dead sign-in link
   * was told *Signed in* and sent back to the club still signed out.
   */
  const signedIn = who.kind === 'person';
  const url = Linking.useURL();

  /*
   * Supabase reports a refused or expired link in the URL rather than by
   * failing, and `_layout.tsx` deliberately swallows that — it handles every
   * deep link in the app and must not interrupt a host over one it does not
   * recognise. So the message is read again here, where it is the whole point
   * of the screen. Reading is all this does; nothing is exchanged.
   */
  const refusal = url === null ? null : refusalIn(url);

  /*
   * A link that worked should not leave anybody on a page about links. The
   * session arrives asynchronously — `_layout` is mid-exchange while this
   * mounts — so this waits for it rather than deciding on the first render.
   */
  useEffect(() => {
    if (!signedIn) return;
    router.replace('/');
    /* N1 — `design/handoff-account-and-names/`: an account with an email is
       asked its name the moment its first sign-in lands, an invite and a
       promo code alike. Required: `your-name.tsx` signs the phone out again if
       it is closed with none. An account that already has one goes home. */
    void myName()
      .then(async (n) => {
        if (n === null) router.push('/your-name');
        /* Another account's nights waiting on this phone: ask before any of
           them is sent (`queueOwner.ts`, owner 30 November). */
        else if ((await heldFor()) !== undefined) router.push('/other-account');
      })
      .catch(() => {
        // No 0029 on this server, or no signal: asked again at the next sign-in.
      });
  }, [signedIn]);

  /*
   * Long enough for the exchange, short enough to not be a wait. Below this,
   * saying "that link did not sign you in" would be a lie about a link that is
   * working — the tokens are still being written to disk.
   */
  /*
   * B129: a link that CARRIES a session is waited for longer. `setSession`
   * makes a network round trip, and on a slow connection 1.2 s ran out while
   * the tokens were still being installed — so a working link was told it did
   * not work, and the person asked for another, which retires the first.
   */
  const carriesSession = url !== null && /access_token=/.test(url);
  const settled = useSettled(loading, carriesSession ? 12000 : 1200);

  if (signedIn) return <Landing title="Signed in" line="Taking you back to the club." />;

  /*
   * IN THE APP'S WORDS, NOT SUPABASE'S (owner, 30 November). This line used to
   * be the server's own `error_description` ("Email link is invalid or has
   * expired") with a paragraph under it about pasting the email's text into a
   * browser. Whatever the server said, there is one thing to do: get a new
   * link. `refusal` still decides that the link failed; it is no longer read
   * out.
   */
  if (refusal !== null || settled) {
    return (
      <Landing
        title="This link doesn’t work any more"
        line="Each link works once, and not for long."
        action={
          <Button
            label="Send a new link"
            variant="primary"
            /* Home FIRST, then the sheet: a sheet is a card over something. */
            onPress={() => {
              router.replace('/');
              router.push('/sign-in');
            }}
          />
        }
      />
    );
  }

  return <Landing title="Signing you in" line="One moment." />;
}

/** Supabase puts the reason in the fragment, and older links in the query. */
function refusalIn(url: string): string | null {
  const fragment = url.includes('#') ? url.slice(url.indexOf('#') + 1) : '';
  const parsed = Linking.parse(url);
  const said =
    new URLSearchParams(fragment).get('error_description') ??
    (parsed.queryParams?.error_description as string | undefined);
  return said === undefined || said === null || said === '' ? null : said;
}

/** True once the session read has finished and a beat has passed after it. */
function useSettled(loading: boolean, wait: number): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (loading) return;
    const id = setTimeout(() => setSettled(true), wait);
    return () => clearTimeout(id);
  }, [loading, wait]);
  return settled;
}

function Landing({
  title,
  line,
  action,
  note,
}: {
  title: string;
  line: string;
  action?: React.ReactNode;
  note?: string;
}) {
  const t = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: t.ground }]} edges={['top', 'bottom']}>
      <View style={styles.page}>
        <Text style={[styles.title, { color: t.text }]}>{title}</Text>
        <Text style={[styles.body, { color: t.muted }]}>{line}</Text>
        {action !== undefined && <View style={styles.action}>{action}</View>}
        {note !== undefined && <Text style={[styles.note, { color: t.muted }]}>{note}</Text>}
      </View>
    </SafeAreaView>
  );
}

/*
 * `/claim`'s measurements, because this is `/claim`'s classification: the two
 * screens in this app that a link lands on cold, with no chrome of either kind.
 * A second set of numbers for the same object is how two screens that should
 * look identical stop looking identical.
 */
const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flex: 1, justifyContent: 'center', paddingHorizontal: space.page, gap: 14 },
  title: { ...type.homeTitle },
  body: { ...type.lede },
  action: { marginTop: space.section - 14 },
  note: { ...type.footnote },
});
