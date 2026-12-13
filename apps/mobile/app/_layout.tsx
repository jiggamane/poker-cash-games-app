import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { FONT_FILES } from '../src/design/fonts';
import * as Linking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTheme } from '../src/design/useTheme';
import { completeSignInFromUrl } from '../src/lib/authLink';
import { loadClubs, retireSeedClubName } from '../src/lib/clubStore';
import { openNight } from '../src/lib/nightStore';
import { loadBook } from '../src/lib/bookStore';
import { useBackupPump } from '../src/lib/backupPump';
import { useHoldWatch } from '../src/lib/handover';
import { useConfirmWatch } from '../src/lib/useConfirmWatch';
import { loadSessionView } from '../src/lib/sessionViewStore';
import { loadThemeChoice } from '../src/lib/themeStore';

/**
 * The navigation shell. 09-navigation.md.
 *
 * NO TAB BAR, ever. The club is the root and the only permanent screen.
 *
 * Every other screen is one of two things, and the list below is where that is
 * decided: a screen you navigate TO is PUSHED (Chrome A, `Screen`), and a
 * screen you open to do ONE THING is a SHEET (Chrome B, `Sheet`). The test:
 * if it ends with a Save, an Add, an Apply or a confirm, it is a sheet; if it
 * is a place you can stay in, it is a push.
 *
 * A sheet is a transparent modal because the design's scrim is not opaque —
 * what is behind sits at .32 and stays visible, which is what tells you the
 * thing underneath is still there and still yours.
 *
 * Headers are off everywhere: each chrome draws its own.
 */
const SHEET = {
  presentation: 'transparentModal',
  animation: 'slide_from_bottom',
  contentStyle: { backgroundColor: 'transparent' },
} as const;
export default function RootLayout() {
  const t = useTheme();
  /*
   * The two faces (`src/design/fonts.ts`). Nothing is drawn until they are in:
   * a first frame in the platform's face that then jumps to Libre Franklin is
   * every figure on the screen changing width under the reader. They are local
   * files, so this is one frame, not a network wait; an error draws anyway, in
   * the platform's face, rather than a blank phone.
   */
  const [fontsIn, fontError] = useFonts(FONT_FILES);

  /*
   * The queue, kept moving — see `backupPump.ts`. At the root for the reason
   * `openNight` is: a deep link or a restored route can make any screen first,
   * and whether a night reaches the server must not depend on which.
   */
  useBackupPump();

  /*
   * And where each passed night is. A phone that handed a night on follows it
   * live; a phone that was handed one learns if its host took it back. Nothing
   * at all for a phone that has never been part of a handover — see `hold.ts`.
   */
  useHoldWatch();
  /* B118: an account confirmed in a browser whose link never came back. */
  useConfirmWatch();

  // Read the night off the device once, at the root, so every screen finds it
  // already there. It comes from SQLite, not the network — the app is fully
  // usable with no connection and no account.
  useEffect(() => {
    /*
     * A FAILURE HERE MUST NOT BE SILENT. If the database cannot be opened the
     * app still renders — the home card reads "Set up the game", because that
     * is what it shows when there is no night — and every screen behind it is
     * inert, with nothing anywhere saying why. That is indistinguishable from
     * a working first run right up until the host tries to seat somebody.
     */
    void openNight()
      .then((night) =>
        /*
         * THE CLUB IS LOADED HERE TOO, for the same reason and one more.
         * Every screen below home reads `useClub` — the setup sheet, the
         * rules, the roster — and nothing loads it but the screen that
         * happens to be first. That held only while home was guaranteed to
         * be first, which a deep link, a restored route or a notification
         * are each enough to break; the screen then renders its empty state
         * for ever, with no error and no way forward.
         *
         * It is chained rather than parallel because the club seeds itself
         * from tonight the first time — the players at that table are its
         * roster — so it has to know the night before it asks.
         */
        loadClubs({
          name: night.groupName,
          players: night.players.map((p) => ({ id: p.id, name: p.name })),
          rules: night.rules,
          ...(night.meId === undefined ? {} : { meId: night.meId }),
        }),
      )
      // The club's name out of an old seed, onto its own — `clubName.ts`.
      .then(() => retireSeedClubName())
      .catch((e) => {
        console.error('openNight failed — the app has no local database', e);
      });
  }, []);

  // Whether the reader has overridden the phone's theme. Read once, here, for
  // the same reason: every screen asks for it and none of them should wait.
  useEffect(() => {
    void loadThemeChoice();
    /* How a past session is read, remembered per user rather than per night —
       `design/handoff-session-views/`. Same shape as the theme above: read once,
       nothing waits for it. */
    void loadSessionView();
    /* Which group and which stretch the book is read at — shared by Sessions
       and My stats, and persisted per user. */
    void loadBook();
  }, []);

  // The sign-in link comes back into the app here. It has to be handled at the
  // root: the link can arrive while the app is cold, backgrounded, or sitting
  // on any screen, and only the shell is guaranteed to be mounted.
  const url = Linking.useURL();
  useEffect(() => {
    if (!url) return;
    void completeSignInFromUrl(url).catch(() => {
      // A stale or already-used link. useSession stays signed out and the
      // sign-in screen remains available; nothing to interrupt the host with.
    });
  }, [url]);

  if (!fontsIn && fontError === null) return null;

  return (
    <SafeAreaProvider>
      {/* Light type over the ink top in both themes: every screen starts on it. */}
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.ground },
          animation: 'slide_from_right',
        }}
      >
        {/* Root, and pushes: the club, the night, the ending flow, settings. */}
        <Stack.Screen name="index" />
        <Stack.Screen name="session" />
        <Stack.Screen name="count-up" />
        <Stack.Screen name="deductions" />
        <Stack.Screen name="settle-up" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="games" />
        <Stack.Screen name="groups" />
        <Stack.Screen name="players" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="club-rules" />
        {/* The rules library — a place, pushed from Settings (`docs/rulings.md` § 2). */}
        <Stack.Screen name="rules" />
        {/* The odds calculator — a tool you stay in, pushed from Settings, Poker tools or Tonight. */}
        <Stack.Screen name="odds" />
        {/* The run-out — the same hands on every street, pushed from the odds calculator (board 19). */}
        <Stack.Screen name="run-out" />
        {/* Poker tools — the home grid's fourth tile: the calculator and the library behind one push. */}
        <Stack.Screen name="tools" />
        {/* Game boosters — Poker tools' third tile: bomb pots, straddles and side games, listed. */}
        <Stack.Screen name="boosters" />
        {/* Pot limit — Poker tools' fourth tile: the most you can bet or raise, and the rule. */}
        <Stack.Screen name="pot-limit" />
        {/*
         * X1 is a PUSH, not a root (S77). There is no watcher's install: every
         * install is a host install with a book in it, so a share link opens
         * the club and pushes the night on top of it, and back returns to the
         * club exactly as it does from Tonight. This supersedes the "Root, for
         * a watcher's install" row in `09-navigation.md`.
         */}
        <Stack.Screen name="watch" />
        {/*
         * X1c is a PUSH. This was a sheet under 1C (rev 10); rev 15 redraws the
         * settled night as Chrome A, and the classification follows the layout:
         * it is a place you stay and read, not something you confirm and
         * dismiss.
         */}
        <Stack.Screen name="settled" />
        {/* E7 is a PUSH: the week after the night is a place you come back to. */}
        <Stack.Screen name="payments" />
        {/* Your plan — a place you stay and read, pushed from Settings (the full board's `plan-*`). */}
        <Stack.Screen name="plan" />

        {/* Sheets. Each of these ends with one action and then gets out. */}
        <Stack.Screen name="player" options={SHEET} />
        <Stack.Screen name="pick" options={SHEET} />
        <Stack.Screen name="log" options={SHEET} />
        <Stack.Screen name="entry" options={SHEET} />
        <Stack.Screen name="seat" options={SHEET} />
        <Stack.Screen name="bill" options={SHEET} />
        <Stack.Screen name="spend" options={SHEET} />
        <Stack.Screen name="bill-rules" options={SHEET} />
        <Stack.Screen name="piggy-bank-rules" options={SHEET} />
        <Stack.Screen name="house-rules" options={SHEET} />
        <Stack.Screen name="money-rules" options={SHEET} />
        {/* One answer, read at the table; and the group's table rules, ending with Save. */}
        <Stack.Screen name="situation" options={SHEET} />
        <Stack.Screen name="table-rules" options={SHEET} />
        {/* One game booster, described — read, then swipe back to the list. */}
        <Stack.Screen name="booster" options={SHEET} />
        {/* Poker tools as a chooser, from Tonight's one tools icon: a tile closes it, then pushes the tool. */}
        <Stack.Screen name="pick-tool" options={SHEET} />
        <Stack.Screen name="rule" options={SHEET} />
        {/* How coarsely the group settles — a money rule, so it ends with a
            Save and is therefore a sheet. Opened from both layers of the
            chain: tonight's money rules, and the club's. */}
        <Stack.Screen name="rounding" options={SHEET} />
        <Stack.Screen name="end-time" options={SHEET} />
        {/* One person's share of one rule, set by hand at the end of the
            night. E3 promises the tap; this is what it opens. */}
        <Stack.Screen name="share" options={SHEET} />
        <Stack.Screen name="sign-in" options={SHEET} />
        <Stack.Screen name="delete-account" options={SHEET} />
        <Stack.Screen name="your-name" options={SHEET} />
        <Stack.Screen name="seat-name" options={SHEET} />
        <Stack.Screen name="member" options={SHEET} />
        {/* A change of plan, confirmed in one sheet over Your plan. */}
        <Stack.Screen name="plan-change" options={SHEET} />
        <Stack.Screen name="promo-code" options={SHEET} />
        <Stack.Screen name="other-account" options={SHEET} />
        <Stack.Screen name="hand-over" options={SHEET} />
        <Stack.Screen name="nudge" options={SHEET} />
        <Stack.Screen name="new-group" options={SHEET} />
        <Stack.Screen name="new-night" options={SHEET} />
        {/* C3, over Players. Its reset and its QR replace this sheet's own
            content rather than stacking a second one on top (S79). */}
        <Stack.Screen name="invite" options={SHEET} />
        {/* Passing the game to a person — `design/handoff-game-admin/`, from
            the Table admin drawer on Tonight. One sheet whose content is
            replaced per step (the list, the confirm), and it ends in the pass. */}
        <Stack.Screen name="pass-game" options={SHEET} />
        {/* What another phone recorded after the night moved — 0017. Ends in
            a confirm: add them, or leave them out. */}
        <Stack.Screen name="late-changes" options={SHEET} />

        {/*
         * X2 is NEITHER. It is the one screen in the app with no chrome at all:
         * it arrives from a link, the reader has not been anywhere, and there
         * is nothing behind it — no chevron, no grabber, and deliberately no
         * close. Presenting it as a card would give it a dismiss gesture that
         * leads nowhere.
         *
         * `auth-callback` is the second of them, and for the same reason — the
         * host has just come back from their mail app. It was missing until
         * B66: `authRedirectUrl()` had been sending the sign-in link to a route
         * with no screen behind it, so a link that worked opened the app onto
         * expo-router's *Unmatched Route* page.
         */}
        <Stack.Screen name="claim" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="auth-callback" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
