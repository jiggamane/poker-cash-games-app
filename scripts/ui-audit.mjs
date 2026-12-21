/*
 * Hold every screen against the handoff's acceptance checks.
 *
 * `ui-check.mjs` compares one screen to the frame it was drawn from. This asks
 * a different question, of all of them at once: does the built app obey the
 * rules that are stated as rules rather than as pixels — the surface ladder,
 * the contrast floor, what may scroll, what may break mid-word?
 *
 * It renders every route at 393 × 852 in both themes and reports per screen.
 * Nothing here needs a board, which is the point: these checks hold whether or
 * not a frame exists for the state.
 *
 *   npm run ui                     # build and serve first
 *   node scripts/ui-audit.mjs      # then this
 *   node scripts/ui-audit.mjs /session /bill --verbose
 *   node scripts/ui-audit.mjs --sheets-only
 *
 * TWO PASSES. The first is every route in both themes at one size, which is
 * the older question. The second is SHEET GEOMETRY across the device matrix in
 * doc 15 § 4 — how tall each of the 25 sheets ends up on an SE, a mini, the
 * reference phone, a Pro Max and two Androids, and whether the panel stops
 * where the boards stop it. Sheet height is the one measurement that changes
 * with the phone, so measuring it at one size measures almost nothing.
 *
 * WHAT IT CANNOT SEE, and why, so nobody reads a pass as more than it is:
 *
 *   · The safe-area insets are 0 on the web, so the checks that measure
 *     against them — the footer button 28 above the screen bottom, nothing
 *     under the status bar or the home indicator, the indicator's own colour —
 *     cannot be measured here. They are device checks.
 *     THE SHEET PASS IS THE EXCEPTION: it stands a real inset up (see
 *     `FAKE_SAFE_AREA`) because sheet height is measured FROM the inset and a
 *     zero one hides the whole class of bug.
 *   · The NATIVE keypad-up state. A fake `visualViewport` stands in for the
 *     browser's keyboard and the footer is checked against it (A8), which is
 *     the build installed to a home screen — but `KeyboardAvoidingView` on a
 *     phone is a device check still.
 *   · THE ROUTE PASS RUNS AT 393 AND AT 360, because a label that fits at 393
 *     can still be cut at 375 — it used to run at 393 alone and leave the rest
 *     to whoever remembered UI_AUDIT_WIDTH, which is how B3 lived through a
 *     clean pass. A Pro Max width is still a hand run: UI_AUDIT_WIDTH=430.
 *   · IT ONLY SEES THE FIGURES THE SEEDED NIGHT HOLDS, which are small. A
 *     column that fits $500 and not $500,000 passes here and fails at a real
 *     table. `scripts/ui-journeys.mjs` plays a big night through the app and
 *     runs these same checks on what comes out.
 */

import { createRequire } from 'node:module';

const require_ = createRequire(import.meta.url);
const { chromium } = require_('playwright');
import { launchOptions } from './chromium.mjs';

const BASE = process.env.UI_CHECK_BASE ?? 'http://127.0.0.1:4321';
/*
 * THE WIDTHS THE ROUTE PASS RUNS AT, and why it is no longer one.
 *
 * It ran at 393 alone, and the note at the top of this file already said what
 * was wrong with that — "a figure that fits at 393 can still be cut at 375" —
 * and left it to whoever remembered to export UI_AUDIT_WIDTH. Nobody did, so
 * in practice the narrow phones were never measured at all. B3 is what that
 * cost: "Custom" on /log fitted its button at 393 by half a point and hung out
 * of both sides of it at 375 and 360, on every phone anyone actually owns, for
 * as long as the screen has existed, under a clean pass.
 *
 * So: the reference phone and the narrowest device in the matrix, every run.
 * 360 is the Android small in DEVICES and is the width everything is tightest
 * at. UI_AUDIT_WIDTH still pins it to one width when you want one.
 */
const WIDTHS =
  process.env.UI_AUDIT_WIDTH === undefined
    ? [393, 360]
    : [Number(process.env.UI_AUDIT_WIDTH)];
const HEIGHT = Number(process.env.UI_AUDIT_HEIGHT ?? 852);
const verbose = process.argv.includes('--verbose');
const sheetsOnly = process.argv.includes('--sheets-only');
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));

/**
 * The sheet geometry constants, kept beside `chrome` in the app's tokens and
 * repeated here because this file is plain node. `Sheet.geometry.test.ts`
 * asserts these two numbers against the tokens, so a change in one that is not
 * made in the other fails `npm run check` rather than quietly weakening this
 * pass.
 */
const SHEET_GAP = 21;
const SHEET_FULL_HEIGHT_BELOW = 700;

/** Every route in the app. The layout is not one. */
const ROUTES = [
  '/', '/session', '/pick', '/seat', '/entry', '/log', '/player', '/bill', '/spend',
  '/count-up', '/deductions', '/settle-up', '/settled', '/payments', '/nudge',
  '/games', '/stats', '/players', '/member', '/groups', '/new-group', '/new-night',
  '/settings', '/club-rules', '/money-rules', '/rule', '/bill-rules', '/piggy-bank-rules',
  '/house-rules', '/sign-in', '/claim', '/invite', '/watch', '/hand-over',
  '/rounding', '/share', '/auth-callback', '/end-time', '/currency', '/pass-game', '/late-changes',
  // The rules library (`docs/rulings.md`): a push from Settings, one answer as a
  // sheet, and the group's table rules as a sheet ending with Save.
  '/rules', '/situation', '/table-rules',
  // The odds calculator: a tool pushed from Settings, no sheet behind it; and
  // the run-out it pushes, the same hands on every street as one picture.
  '/odds', '/run-out',
  // Poker tools: the home grid's fourth tile, a push holding the calculator and
  // the library (the canvas "Odds and rules, where they live", 25 October).
  '/tools',
  // Game boosters: Poker tools' third tile (9 November), a push listing them,
  // and one booster described as a sheet.
  '/boosters', '/booster',
  // Poker tools as a sheet: what Tonight's one tools icon opens (9 November).
  '/pick-tool',
  // Account and names (9 November, `design/handoff-account-and-names/`): the
  // delete-account sheet, the name step, and renaming your own seat.
  '/delete-account', '/your-name', '/seat-name',
  // Your plan and its change sheet (the full board's `plan-*`, 27 November).
  '/plan', '/plan-change',
  // A promo code on an existing account, and another account's nights (30 November).
  '/promo-code', '/other-account',
];

/*
 * ROUTES THAT ARE NOTHING WITHOUT THEIR PARAMS.
 *
 * A route in the list above is opened at its bare path, and a screen that
 * needs to be told WHICH rule and WHICH person renders its empty fallback
 * instead — a titled sheet with no body. Every check in this file then passes
 * over it, because a sheet holding nothing holds nothing wrong, and the route
 * counts as covered in the tally at the top of `docs/screens.md`.
 *
 * That is how B14 lived: /share has been in ROUTES since B2 added it, and what
 * the pass measured all that time was the fallback. Its preset row — the one
 * carrying "Custom", the exact string B3 was about — was never on screen at
 * any width, in either theme, on any run.
 *
 * So a route may name a query string, and it is opened with it. The values
 * below are the seeded night's own (`apps/mobile/src/data/sampleNight.ts`):
 * the bill, and somebody sitting at it. The seeded night is still being played,
 * so the figures on it are zero — what this pass needs is the ROW, and the
 * widest thing on it is the word "Custom" either way. `ui-journeys.mjs` is
 * where the sheet meets real money. Add a line here for any other screen whose
 * real state needs an argument.
 */
const PARAMS = {
  /*
   * 14 Sep · the editor in its TALLEST state, which is a fee charged by the
   * hour: it is the only kind carrying both *Charged by* and *Never more than*
   * on top of the six How much chips. Bare, the route opens on a percentage
   * and this pass would measure the short sheet for ever, which is B14's
   * mechanism exactly — a route in the list, a state never on screen.
   */
  // B161: a FEE, named — bare, a new rule drafts as a piggy bank, which since
  // 21 Dec offers two kinds and so is no longer the tallest state.
  '/rule': '?kind=per_player_time&destination=host_fee',
  '/share': '?rule=kitchen&player=seed-lena',
  // Dana is the one the seeded night has already cashed out, so this is the
  // summary card with all THREE figures on it. Bare, the route renders one
  // line — "Nobody by that name tonight" — which is what the pass measured
  // until B15.
  '/player': '?id=seed-dana',
  // The situation with the longest verified-shape answer and a tournament row;
  // bare, the route renders a titled sheet with nothing in it.
  '/situation': '?id=showdown.mucked-winner',
  // The canvas's own hand (board 19): A♥K♥ all in against 2♣2♦, run out Q♥ J♥
  // 3♠ 7♣ K♣. Bare, the route says to deal a hand first and draws nothing.
  '/run-out': '?h=AhKh,2c2d&b=QhJh3s7cKc',
  // The booster with the most on it since 9 November — four steps and four
  // choices with nine options under *Choose your version*.
  // Bare, the route renders a titled sheet with nothing in it.
  '/booster': '?id=button-game',
};

/** The URL a route is actually opened at. */
const urlOf = (route) => BASE + route + (PARAMS[route] ?? '');

/*
 * ROWS THE BOARD DRAWS THAT THE SCREEN MUST STILL SHOW.
 *
 * Every other check in this file asks whether what is on the screen obeys the
 * rules. None of them can see something that is NOT on the screen, and that is
 * a whole class of fault on its own: O1 shipped without its first drawn row —
 * *Stakes*, "$5 / $5" — for weeks, and no tool in the repo could say so. The
 * frame check measures the panel, the sheet pass measures its height, the room
 * pass measures contrast and overflow, and a screen missing a row passes all
 * three, because everything still on it is perfectly correct.
 *
 * So: the literal words the board puts on a screen, per route. A row deleted,
 * renamed, or flagged back out of existence takes this red.
 *
 * KEEP IT TO WHAT THE BOARD ACTUALLY DRAWS. This is not a place to pin copy
 * that seemed nice — every string below is on an artboard in
 * `design/handoff-rev18/boards/`, and the point is broken by the first one
 * that is not. A screen may hold MORE than its board (O1 states the currency,
 * which is drawn nowhere); it may not hold less.
 *
 * A row leaves this map ONLY when a decision has removed the row itself — not
 * because a screen stopped showing one. Exactly one has, and the entry below
 * names it.
 */
const DRAWN = {
  /*
   * `design/handoff-game-settings/`, frame O1c-2 — the sheet that opens a
   * night, redrawn on 10 September. It supersedes "O1 New session" on Journey
   * Map 1 and moves nothing else.
   *
   * THE FIVE SETTINGS ROWS ARE NOT HERE ANY MORE, and their absence is that
   * cut rather than the fault B4 exists to catch. *Stakes*, *Default buy-in*,
   * *Currency*, *Money rules* and *Rounding* were the top half of this screen;
   * they are two lines and a *Change* pill now, and the rows themselves are on
   * **Game details**, one tap in. They are still held to — `BEHIND` below
   * opens that face and asks for every one of them — and that is the whole
   * reason `BEHIND` exists: a row moved behind a control is not a row removed,
   * and a map that cannot tell those apart stops being worth reading.
   *
   * *Find a player* went with them. The group is on this screen now, every
   * unseated name a chip of its own, and the dashed cell at the end of the
   * grid reads *Someone new*.
   *
   * *Start time* is drawn on the older board and is deliberately in neither
   * place. The row was removed on 29 August: a night is stamped with the clock
   * at the moment its table is opened, so there is nothing left to set.
   */
  '/new-night': ['Who is playing', 'Change', 'Someone new'],

  /*
   * `design/handoff-count-up-header/`, option `1b` — the header block, which is
   * the whole of that cut. It retires layout 2a from `design/handoff-E2/`.
   *
   * BOTH SUMS ARE HERE ON PURPOSE, and that has not changed with the block
   * they are drawn in. The card before them showed one figure against the
   * chips still on the table, which is the same arithmetic with half of it off
   * screen: a night missing a cash-out reads DONE, because the money nobody
   * entered was subtracted out of both sides before they were compared. "A
   * screen that only says BALANCED is not checkable" is the E2 handoff's own
   * sentence, and these two lines are what hold it — a later pass that drops a
   * sum to buy width takes this red rather than shipping.
   *
   * WHAT WENT WITH THE COLUMNS. `LEFT TO ACCOUNT FOR` is gone and is not to be
   * put back: the verdict strip and the state eyebrow both came off in rev 18,
   * because the signed gap, its colour and the percentage beside it say what
   * the strip said in words. The gap itself is a signed figure rather than a
   * fixed string, so what stands for it here is the pair of captions — the
   * only two strings the block has left.
   *
   * The seeded night is mid-count, so the second caption carries its
   * still-to-count clause and the two groups below are both drawn. The block's
   * states are covered by `balance.test.ts` and played through in
   * `ui-journeys.mjs`.
   */
  '/count-up': [
    /*
     * `In play` WHERE THE CUT WRITES `Bought in` — 5 September, on the owner's
     * instruction, and this line is the one that went red for it, which is the
     * pass working rather than the pass being wrong.
     *
     * The same $5,000 was `total in` on Tonight, `BOUGHT IN` here and
     * `PRIZEPOOL` on E6: one figure under three nouns, on three screens a host
     * sees inside ten minutes. `/watch` already said `IN PLAY`, so that is the
     * word everywhere. The half of the equation this row is here to hold is
     * unchanged — it is still both sides, and still named.
     *
     * IT SURVIVED THE REBUILD DELIBERATELY. The 6 September cut draws the
     * caption as `Bought in · 8 players`, which is the board's word again in
     * sentence case; the decision above is a day older than that cut and about
     * every screen rather than this one. `docs/screens.md` carries it and what
     * it costs. Do not put `Bought in` back by reading the cut.
     */
    'In play',
    /* `Accounted for` went, owner, 23 November (the full board's README, "Count
       up header"): the line starts with the count itself. */
    /*
     * THE THREE GROUPS — `design/handoff-count-up-to-settled/boards/Cashed Out
     * States.dc.html`, frame `1a`, and `docs/05-active-vs-settled.md`.
     *
     * They replace *Still seated* and *Already confirmed*, which were the two
     * this list had until 1 September. The middle header's qualifier is here
     * with them because it is the load-bearing part: the right-hand column
     * means a stack above it and a signed result below it, and nothing else on
     * the row says which. The doc's own sentence — "do not shorten it to
     * *result*" — is a string this can hold to.
     *
     * A HEADER IS DRAWN AT ZERO TOO, so none of these three can go missing on
     * a night at any stage of its count. That is what makes them worth asking
     * for here rather than only on the seeded mid-count night.
     */
    'STILL TO COUNT',
    'COUNTED',
    /*
     * TWO GROUPS, NOT THREE, SINCE 6 SEPTEMBER. `CASHED OUT EARLIER` was here
     * and is gone: on the owner's instruction every cash-out counts equally on
     * this screen whenever it happened, so the finished half is one ranked
     * group holding both kinds. The heading it lost is carried by the row —
     * `cashed out 10:45` against `counted $960` — which is the string below.
     *
     * This is deliberately NOT a `DRAWN` finding. The board draws three and the
     * screen shows two, which is the shape B4 exists to catch; `docs/screens.md`
     * carries the decision, and a session that re-splits them by reading a board
     * should take this comment as the answer.
     */
    'cashed out',
    /* `not counted yet` went with the same decision that took the qualifier off
       the labels — `design/handoff-player-list/`, 3 September. An active row's
       fact is what they have IN, and what says they are not counted is the
       group they are in and the em dash where a result would be. The words were
       the row apologising for having no figure. */
    'Count',
    'Next',
  ],

  /*
   * `Cashed Out States.dc.html`, frame `2a` — the game screen with treatment
   * `1a` applied, which is the reference for Tonight. Nothing else on this
   * screen changed and nothing else is asked for here.
   *
   * The seeded night has somebody already cashed out, so both groups are
   * drawn. Were it a fresh table, CASHED OUT would still be on screen at `· 0`
   * — which is the rule these two strings exist to hold.
   */
  /* `RESULT BEFORE DEDUCTIONS` came off both labels on 3 September —
     `design/handoff-player-list/`. The qualifier existed because the row did
     not say "finished" on its own; the slab says it, so the label is a name and
     a count. A screen that puts the words back is drawing a row that has
     stopped carrying its own meaning. */
  /*
   * And, since `design/handoff-game-admin/` (26 September), the role line
   * under the title, which says which phone this is: on the phone that opened
   * the night it reads "You’re recording · started 20:05". (The Pass row lives
   * behind the drawer and needs a server, so it is not asked for cold.)
   */
  '/session': ['STILL PLAYING', 'CASHED OUT', 'You’re recording'],

  /*
   * The same cut, § 05: GR4 gets a two-way filter and groups by who can run a
   * game. The filter's two segments and the first group are on the cold
   * screen; *Can take a game* needs a claimed member, which the sample club
   * does not have.
   */
  '/players': ['Everyone', 'Who can run a game', 'Runs the games'],

  /*
   * ⚠ NO `/settled` ENTRY, still, and it is not an oversight — see the
   * paragraph in `docs/screens.md`. `/settled` reads the night the app holds,
   * the seeded night is still being played, so the route pass opens the *Not
   * settled* fallback and would go red on a screen that is behaving perfectly.
   * The kicker and the formula line are held by `ui-journeys.mjs`, which plays
   * a night through to settled and stops on it.
   */
};

/*
 * ROWS A DECISION PUT ON A SCREEN THAT NO BOARD DRAWS.
 *
 * `DRAWN` above is the board's own words and is kept pure — every string in it
 * is on an artboard, which is what makes it worth anything. This is the other
 * half of the same fault: a row the design never drew, added because a decision
 * was taken, is exactly as invisible to every other check in this file and
 * exactly as easy for a later pass to delete by accident. O1 shipped for weeks
 * without *Stakes* and nothing could say so; the rows below would go the same
 * way.
 *
 * Each entry names the decision, because a row nobody can trace back to one
 * does not belong on a screen at all.
 */
const DECIDED = {
  /*
   * 30 Aug · the bill, and who paid it, on the two screens where the deductions
   * are actually argued about.
   *
   * `11-bill-and-piggy-bank.md` under "After the count" has always allowed a
   * spend added during settle-up. The engine allowed it; no screen in the
   * ending flow could reach it, so the host left the flow, found the table,
   * opened the drawer and the bill, and walked forward through the count again.
   */
  '/money-rules': ['The bill', 'Add a spend'],

  /*
   * 14 Sep · fees that are not a share of a win — `docs/fees.md`.
   *
   * No handoff cut draws a rule charged by the hour, so neither section below
   * is in `DRAWN` and neither can ever be: there is no board to be pure
   * against. They are here instead. *Charged by* is what makes a time rule
   * settle at all — the engine and the database both refuse one with no period
   * — and *Never more than* is the ceiling, which is the half of a rake
   * nobody states on its own.
   *
   * Opened with `?kind=per_player_time`; see PARAMS.
   */
  '/rule': ['Charged by', 'Never more than', 'Each, by the hour'],

  /*
   * /deductions is NOT here, and the reason is the one PARAMS is about.
   *
   * The seeded night is mid-count, so opening the route bare renders E3's
   * "Not yet" state — no stack counted, no figures, and correctly no bill. A
   * row asked for here would be red on a screen that is behaving perfectly, and
   * the fix for that would be to stop asking, which is how a check quietly
   * stops checking. The bill on E3 is real only once a night has been counted,
   * so `ui-journeys.mjs` owns it: mid-run, with the count in, it taps *Add a
   * spend* on that screen, types a figure on the pad, names who paid it, and
   * asserts the spend lands on the bill it was added to.
   */
};

/*
 * A SCREEN'S SECOND FACE, one tap in — the rows it keeps behind a control.
 *
 * Both maps above ask their question of a route opened cold, which is the only
 * state a URL can put this app in. That was enough while every drawn row was on
 * the first screenful. `design/handoff-game-settings/` ended that: five
 * settings that used to be five list rows on O1 are two lines and a *Change*
 * pill, and the rows themselves are on **Game details**. Nothing was removed —
 * and to a check that only reads the bare route, nothing removed and everything
 * removed look exactly alike.
 *
 * So this taps the named control and asks for the rows behind it. `tap` is the
 * control's own words, matched exactly; `rows` is the same case-insensitive
 * substring check the two maps above run, on whatever the tap opened.
 *
 * IT RUNS LAST OF THE COPY CHECKS, because it changes what is on the screen.
 * Everything after it — `GONE`, the keypad, A8's footer — then runs against the
 * second face, which is not a compromise: those three are asked of every screen
 * in the app and the face behind a pill is a screen in the app.
 *
 * Keep it to a control that OPENS something. A tap that saves, dismisses or
 * writes a row is not a thing a check may do to a screen.
 */
const BEHIND = {
  /*
   * O1d Game details, behind O1c-2's *Change*. Five of these six were rows of
   * *The game* on the board this cut supersedes; *The money* is the card they
   * now sit in, and it is asked for so that a build which loses the card but
   * keeps the rows reads as the change it is.
   */
  '/new-night': {
    tap: 'Change',
    rows: [
      'The money',
      'Stakes',
      'Standard buy-in',
      'Currency',
      'Round to the nearest',
      'Money rules',
    ],
  },
};

/*
 * WORDS A DECISION HAS REMOVED, which must be on NO screen.
 *
 * The mirror of the two maps above, and it exists because removing a control
 * from an app is not one edit. "Taken from" was a segmented control in the rule
 * editor, and the setting behind it was then explained in words on the house
 * rules and on the piggy-bank rules — three screens, one of which had the
 * sentence the wrong way round. Deleting the control leaves the sentences, and
 * nothing in this file could see them: a screen explaining a setting that no
 * longer exists is perfectly laid out.
 *
 * Checked on EVERY route rather than per screen, because "wherever it appears"
 * is the actual requirement. Keep this list to strings specific enough that an
 * unrelated screen cannot say them by accident.
 */
const GONE = [
  // 26 Sep · `design/handoff-game-admin/`: the game is passed to a PERSON from
  // the drawer, and nobody types a code. The two code sheets went with it, and
  // so did X1's "kept by Marek" line — every phone reads the same role line.
  'Pass the book',
  'Take over a night',
  'kept by ',
  // 30 Aug · every rule is taken off the gross win. `MoneyRule.basis` survives
  // in core so a night already stored as `net_after_others` still settles as it
  // did — see the header of `src/components/RuleFields.tsx` — but nothing in
  // the interface offers the choice or describes it any more.
  'Taken from',
  'after the other rules',
  'win after the bill',
  'What is left after the others',
];

/*
 * SCREENS WHERE AN AMOUNT IS TYPED ON THE APP'S OWN PAD.
 *
 * A keypad rather than the system keyboard, for the reason `Keypad.tsx` gives:
 * the amount is the whole point of the screen and a keyboard sliding up covers
 * both the running figure and the button that commits it. A screen in this list
 * with no pad on it is a figure that cannot be changed — which is what L3 was,
 * for as long as the spend sheet drew its pad only when adding. See B24.
 *
 * The backspace key is what is looked for: every pad has exactly one, it is
 * labelled rather than drawn with a glyph the DOM can match, and unlike the
 * digits it cannot be a figure that happens to be on the screen.
 */
const KEYPAD = ['/log', '/spend', '/share', '/end-time'];

/*
 * SCREENS WHOSE HEAD MOVES WITH THE BODY, and how much of it.
 *
 * Check 1 in doc 15 § 5 — "no screen scrolls as a whole; only lists scroll" —
 * is a rule against an ACCIDENT: the head used to sit inside the scroll view
 * on every screen, so a long body carried the title and the back button off
 * the top and left the reader with no way to say where they were. That is
 * still the default and still what goes red below.
 *
 * A screen may now opt out, per screen, by passing `headScroll` to `Screen`:
 *
 *   'meta'  the title row is pinned and the line under it scrolls away
 *   'all'   the whole head goes, back button included — a screen that is one
 *           long list and nothing else
 *
 * This map is the list of screens that have, and it is a two-way check rather
 * than a mute. A route on it must actually scroll what it says it scrolls; a
 * route off it may scroll nothing. So the fault this file was written to catch
 * comes back red the moment a screen picks the behaviour up by accident, and
 * a screen that was given it on purpose says so here, in the place somebody
 * resolving a conflict in `Screen.tsx` will look.
 */
/*
 * ⚠ EMPTY SINCE 24 NOVEMBER. The full board puts every title on the ink top in
 * white; carried into the scroller it would be white on the white sheet, so
 * `Screen` pins the head on every screen and ignores `headScroll`. The four
 * entries below are the arguments that were made for scrolling it, kept as a
 * record (`HEAD_SCROLLS_BEFORE`), and every screen is now held to the pinned
 * head. A screen that wants its head back in the scroller has to come with a
 * design for a white title on the sheet.
 */
const HEAD_SCROLLS = {};
const HEAD_SCROLLS_BEFORE = {
  // 30 Aug. My stats is read for a while — a month can be a dozen nights — and
  // the club name is part of what is being read.
  '/stats': 'meta',
  // 30 Aug. The roster reaches thirty-odd rows and there is nothing else on
  // the screen; 90 points of pinned chrome cost a row and a half on every
  // phone and say nothing the list does not.
  '/players': 'all',
  // 9 Sept. Sessions is the list and nothing else — no card, no summary, no
  // chart — and it runs to every night the reader has played. The same argument
  // as the roster: pinned chrome over a screen that IS a list costs a row and a
  // half and says nothing the list does not.
  '/games': 'all',
  // 8 Sept. The settled night is a ranked list and the ranking IS the content:
  // at eight players it wants every point on the phone, and the head is 97 of
  // them saying the date you already knew. Same argument as the roster, one
  // screen further on. The FOOTER still does not move — `Who pays whom` is the
  // one thing here you act on.
  //
  // ⚠ Cold, this route draws its *Not settled* fallback rather than a night, so
  // what the probe below reads is that screen's head. It carries `headScroll`
  // too, deliberately: all three `Screen`s in `settled.tsx` are on the same
  // behaviour, so this entry cannot be satisfied by one of them and broken on
  // another. See the note further down about /settled and /payments rendering
  // empty cold.
  '/settled': 'all',
};

/** Which side of the scroller each half of the head ended up on. */
const HEAD_PROBE = `
(() => {
  const inScroller = (id) => {
    const el = document.getElementById(id);
    if (el === null) return null;
    for (let n = el.parentElement; n !== null; n = n.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return true;
    }
    return false;
  };
  return { title: inScroller('screen-title'), meta: inScroller('screen-meta') };
})()
`;

const ROOM = `
(() => {
  const px = (v) => Math.round(v * 100) / 100;

  /* The least air allowed under a meta line carrying a control — B68. The two
     cuts draw 12 and 14; the floor is 10 so that a screen taking the smaller
     of the two still passes and only an absent gap fails. */
  const META_FLOOR = 10;

  const rgb = (s) => {
    const m = /rgba?\\(([^)]+)\\)/.exec(s || '');
    if (!m) return null;
    const [r, g, b, a] = m[1].split(',').map((n) => parseFloat(n));
    return { r, g, b, a: a === undefined ? 1 : a };
  };

  /** The colour actually behind an element, after every transparent ancestor. */
  const painted = (el) => {
    for (let n = el; n !== null; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c !== null && c.a > 0.99) return { el: n, c };
    }
    const c = rgb(getComputedStyle(document.body).backgroundColor);
    return c === null ? null : { el: document.body, c };
  };

  const lum = ({ r, g, b }) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };

  const contrast = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
  };

  const hex = ({ r, g, b }) =>
    '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

  const label = (el) => {
    const t = (el.textContent || '').trim().replace(/\\s+/g, ' ');
    return t.length > 34 ? t.slice(0, 34) + '…' : t;
  };

  const all = [...document.querySelectorAll('div, span, p, h1, h2, h3, a, button')];
  const findings = [];

  // ---- 8 · no surface sits on a surface of its own colour -----------------
  for (const el of all) {
    const own = rgb(getComputedStyle(el).backgroundColor);
    if (own === null || own.a < 0.99) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    // A screen root painting the app's ground over the app's ground is not a
    // surface on a surface — it is the same single level, stated twice. The
    // rule is about a CARD that repeats the panel under it, so only inset
    // blocks count.
    if (r.width >= window.innerWidth - 1 && r.height >= window.innerHeight - 1) continue;
    // THE FULL BOARD (approved 22 November) puts white cards on the white
    // sheet on purpose: what separates them is the card's own soft shadow
    // (L2), or, for a field, its outline — "nothing grey under content,
    // inputs are outlined". A block that carries either is not invisible, so
    // it is not this fault. One with neither still is.
    const cs = getComputedStyle(el);
    // A shadow counts only if it can be seen: the dark theme's lift is a
    // transparent one, applied everywhere so a card need not ask which theme.
    const shadows = (cs.boxShadow || 'none') === 'none' ? [] : cs.boxShadow.split(/,(?![^(]*[)])/);
    if (shadows.some((x) => !x.includes('rgba(0, 0, 0, 0)'))) continue;
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && (rgb(cs.borderTopColor)?.a ?? 0) > 0.05) continue;
    const under = painted(el.parentElement);
    if (under === null) continue;
    if (hex(own) === hex(under.c)) {
      // A block that only paints what is already there is invisible: either it
      // wants a different level of the ladder or it does not want a fill.
      findings.push({
        check: 'surface-on-itself',
        detail: hex(own),
        where: label(el),
        box: { w: px(r.width), h: px(r.height) },
      });
    }
  }

  // ---- 9 · text clears 4.5:1 against what is behind it --------------------
  const seen = new Set();
  for (const el of all) {
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    if (!text) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.opacity === '0') continue;
    const fg = rgb(s.color);
    const bg = painted(el);
    if (fg === null || bg === null) continue;

    // Opacity on the element mixes it toward its ground before it is read.
    const o = parseFloat(s.opacity);
    const mixed =
      o >= 0.999
        ? fg
        : {
            r: fg.r * o + bg.c.r * (1 - o),
            g: fg.g * o + bg.c.g * (1 - o),
            b: fg.b * o + bg.c.b * (1 - o),
          };

    const ratio = contrast(mixed, bg.c);
    const size = parseFloat(s.fontSize);
    const weight = Number(s.fontWeight) || 400;
    // WCAG large text: 18.66px bold, or 24px. Everything else needs 4.5.
    const floor = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    if (ratio < floor) {
      const key = label(el) + hex(mixed) + hex(bg.c);
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({
        check: 'contrast',
        detail: ratio + ':1 needs ' + floor + ' · ' + hex(mixed) + ' on ' + hex(bg.c),
        where: label(el),
        box: { size: px(size), weight },
      });
    }
  }

  // ---- 10 · the head is drawn whole ----------------------------------------
  //
  // B100. The meta line is a Text in the column above the scroller, and on the
  // web a Text shrinks: a body taller than the phone squeezed it to twelve
  // points holding an eighteen-point line, descenders gone, on every long
  // pushed screen. Contrast, overflow and wrapping all passed — the text was
  // there, legible by every measure but the one that asks whether all of it
  // was drawn. So this asks that: the box each named head element is given
  // must hold the text it was given.
  //
  // WITH A TENTH OF SLACK, and the tenth is not the fault. The title is set
  // 32 on a 33.6 line, which is the board's own figure, and Figtree's line box
  // for a 32-point face is 36 — so every title in the app reads "34 holding
  // 36" and is drawn whole, because that box is the font's ascent and descent
  // reserve rather than ink. The squeeze this is for took a third of the
  // line, not a fifteenth; anything inside the tenth is the type being set as
  // it was drawn.
  for (const id of ['screen-title', 'screen-meta', 'sheet-title']) {
    const el = document.getElementById(id);
    if (el === null) continue;
    if (el.scrollHeight > el.clientHeight * 1.1) {
      findings.push({
        check: 'head-clipped',
        detail: px(el.clientHeight) + ' holding ' + px(el.scrollHeight),
        where: label(el),
        box: { w: px(el.getBoundingClientRect().width) },
      });
    }
  }

  // ---- 6 · nothing breaks inside a word -----------------------------------
  //
  // Measured off the text node itself: a word that fits on one line has one
  // client rect, and a word broken across lines has two. Box height cannot
  // answer this — padding makes a one-line label look like three.
  for (const el of all) {
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;
      const t = node.textContent.trim();
      if (t === '' || /\\s/.test(t)) continue; // one word only
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
      if (rects.length > 1) {
        findings.push({
          check: 'mid-word-break',
          detail: t + ' broken across ' + rects.length + ' lines',
          where: label(el),
          box: { w: px(rects[0].width) },
        });
      }
    }
  }

  // ---- A8 · money raises a digits keypad ----------------------------------
  //
  // Every amount field is marked with testID "amount" at the source, so this
  // is the whole set rather than a guess at which boxes hold money. A decimal
  // keyboard is a finding too: amounts are integers in minor units and Money
  // refuses anything fractional, so a keypad offering a dot offers a value the
  // engine will throw on.
  for (const el of document.querySelectorAll('[data-testid="amount"]')) {
    const mode = el.getAttribute('inputmode') ?? el.inputMode ?? '';
    if (mode !== 'numeric') {
      findings.push({
        check: 'amount-keyboard',
        detail: mode === '' ? 'no inputmode — raises the full keyboard' : 'inputmode ' + mode,
        where: el.getAttribute('placeholder') || el.value || 'an amount field',
      });
    }
  }

  // ---- A FIGURE IS NEVER CUT OFF ------------------------------------------
  //
  // A truncated word is a nuisance; a truncated NUMBER is a lie. "−4,5…" reads
  // as a different amount from −4,543, and on a screen whose whole job is
  // money that is the one thing that must never happen. Names may ellipsise.
  //
  // Two ways it goes wrong and both are checked: the text is wider than the
  // box that holds it (clipped, with or without an ellipsis), or the box
  // itself has been pushed past the edge of the phone.
  const FIGURE = /^[-+\u2212]?[^0-9]{0,3}[0-9][0-9.,\u00a0 ]*(k|M)?[^0-9]{0,3}$/;

  for (const el of all) {
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join('');
    if (own === '' || !FIGURE.test(own) || !/[0-9]/.test(own)) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.opacity === '0' || s.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;

    // Clipped: the text needs more room than the box gives it. One pixel of
    // slack for the sub-pixel widths a browser rounds to.
    if (el.scrollWidth > el.clientWidth + 1) {
      findings.push({
        check: 'figure-clipped',
        detail: own + ' needs ' + px(el.scrollWidth) + ' in ' + px(el.clientWidth),
        where: own,
      });
      continue;
    }

    // Off the phone. The right edge is the one that goes; the left is checked
    // too because a row that overflows can push its first cell out instead.
    if (r.right > window.innerWidth + 1 || r.left < -1) {
      findings.push({
        check: 'figure-off-screen',
        detail: px(r.left) + '\u2026' + px(r.right) + ' in ' + window.innerWidth,
        where: own,
      });
      continue;
    }

    // OUT OF THE CARD THAT HOLDS IT, which is how this actually goes wrong:
    // nothing clips, nothing leaves the screen, and a figure simply sits
    // outside the box it belongs to with a border ruled through it. The box is
    // the nearest ancestor that draws itself — a fill or a rounded edge.
    const box = (() => {
      for (let n = el.parentElement; n !== null; n = n.parentElement) {
        const st = getComputedStyle(n);
        const filled = rgb(st.backgroundColor);
        const rounded = (parseFloat(st.borderTopLeftRadius) || 0) >= 6;
        if ((filled !== null && filled.a > 0.01) || rounded) return n;
      }
      return null;
    })();
    if (box !== null && box !== el) {
      const b = box.getBoundingClientRect();
      const pad = getComputedStyle(box);
      const right = b.right - (parseFloat(pad.paddingRight) || 0);
      const left = b.left + (parseFloat(pad.paddingLeft) || 0);
      if (r.right > right + 1 || r.left < left - 1) {
        findings.push({
          check: 'figure-out-of-its-box',
          detail: px(r.left) + '\u2026' + px(r.right) + ' in ' + px(left) + '\u2026' + px(right),
          where: own,
        });
      }
    }
  }

  // ---- A LABEL STAYS INSIDE THE CONTROL THAT HOLDS IT ---------------------
  //
  // The figure checks above are about numbers, because a truncated number is a
  // lie. This one is about the CONTROL, and it catches the thing that keeps
  // going wrong on a row of chips: a word that is wider than the padding box
  // of the button drawn around it, so it sits on — or through — its own edge.
  //
  // Nothing else here could see it. It does not clip (a Pressable draws no
  // overflow rule, so the label simply hangs out of both sides), it does not
  // leave the phone, and figure-out-of-its-box skips it the moment the label
  // is a word rather than an amount. "Custom" on /log came out through both
  // sides of its button on every phone narrower than 393, from the day the
  // screen was built, and the audit printed a clean pass over it — B3. B2 was
  // the same fault on /rounding, caught only because that label was a figure.
  //
  // Measured off the label's own BOX, never off a range rect: a label with
  // numberOfLines is clipped and ellipsised, so its box is the clipped box and
  // says the truth, while a range still reports the full untruncated width and
  // would report every ellipsised row in the app as a finding.
  for (const control of document.querySelectorAll('[role="button"]')) {
    // Only the innermost control: a row that is itself pressable and holds
    // pressable children measures its children's labels against its own
    // padding, which is not what either box is for.
    if (control.querySelector('[role="button"]') !== null) continue;
    const cs = getComputedStyle(control);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
    const cb = control.getBoundingClientRect();
    if (cb.width < 8 || cb.height < 8) continue;

    const padLeft = cb.left + (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0);
    const padRight = cb.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);

    for (const el of control.querySelectorAll('*')) {
      const own = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join('');
      if (own === '') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Half a point of slack for the sub-pixel widths a browser rounds to.
      if (r.left < padLeft - 0.5 || r.right > padRight + 0.5) {
        findings.push({
          check: 'label-out-of-its-control',
          detail:
            own + ' at ' + px(r.left) + '…' + px(r.right) +
            ' in a padding box of ' + px(padLeft) + '…' + px(padRight),
          where: label(control),
          box: { w: px(r.width), control: px(padRight - padLeft) },
        });
      }
    }
  }

  // ---- a filter on the meta line keeps a floor under it -------------------
  //
  // B68. Screen draws its meta line with padding above and none below, which
  // is right for a line of text: the first element of the body brings its own
  // margin and the two together are the gap the boards draw. Put a dropdown on
  // that line and the row is 34 points tall instead of 16, and what the list
  // meets is the button edge rather than a baseline with air under it — on
  // Sessions "All groups" sat on Tue 4 August, on the past session
  // "Final, detailed" sat on the first player.
  //
  // NOTHING HERE COULD SEE IT. Every check above is about a collision — a
  // figure clipped, a label through its own edge, a surface on itself — and a
  // gap of zero is not a collision: everything was laid out exactly as
  // written. This is the audit's first assertion about SPACE, and it is
  // measured off the row's CONTENT rather than its box, because the fix is
  // padding and padding is inside the box: bottom of the tallest child to top
  // of whatever follows.
  const metaText = document.getElementById('screen-meta');
  const metaRow = metaText === null ? null : metaText.parentElement;
  // A meta line with nothing on the end of it IS the text, and its parent is
  // the head — a column with the title and the whole body in it. The row is
  // the one Screen builds for a control: a flex ROW holding the text and the
  // control, and both halves of that are asserted rather than either alone,
  // because the head would otherwise pass the child count on every screen.
  const isRow =
    metaRow !== null &&
    metaRow.children.length > 1 &&
    getComputedStyle(metaRow).flexDirection === 'row';
  if (isRow) {
    let content = -Infinity;
    for (const kid of metaRow.children) {
      const k = kid.getBoundingClientRect();
      if (k.height > 0) content = Math.max(content, k.bottom);
    }
    let after = metaRow.nextElementSibling;
    while (after !== null && after.getBoundingClientRect().height === 0) {
      after = after.nextElementSibling;
    }
    if (after !== null && content > -Infinity) {
      const gap = after.getBoundingClientRect().top - content;
      if (gap < META_FLOOR) {
        findings.push({
          check: 'meta-row-floor',
          detail: px(gap) + ' under the control, want ' + META_FLOOR,
          where: metaText.textContent.trim(),
        });
      }
    }
  }

  // ---- and the meta line itself is never cut off --------------------------
  //
  // B81. The figure pass above is deliberately about NUMBERS - a truncated
  // name is a nuisance and a truncated amount is a lie - so it lets any run of
  // words ellipsise, and the line under a screen's title went on doing exactly
  // that, twice. It read "Settled - 9h 57m - 8..." on a 393 phone, which is not
  // a name giving way: it is a header sentence losing a whole term, and every
  // term on it was there because nothing else on the screen says that fact.
  //
  // So this one check carves the meta line out of the names rule. It is one
  // element, it is the app's own, and its job is to state facts in full - if
  // it cannot, the line is too long for the row rather than too unimportant to
  // read. numberOfLines={1} means a clipped line reports a scrollWidth past
  // its box, which is the same signal figure-clipped reads.
  if (metaText !== null && metaText.scrollWidth > metaText.clientWidth + 1) {
    findings.push({
      check: 'meta-line-truncated',
      detail: 'needs ' + px(metaText.scrollWidth) + ' in ' + px(metaText.clientWidth),
      where: metaText.textContent.trim(),
    });
  }

  // ---- 1 · only lists scroll ----------------------------------------------
  const doc = document.scrollingElement;
  if (doc && doc.scrollHeight > doc.clientHeight + 1) {
    findings.push({
      check: 'screen-scrolls',
      detail: doc.scrollHeight + ' in ' + doc.clientHeight,
      where: 'the document',
    });
  }
  for (const el of all) {
    const s = getComputedStyle(el);
    if (!/(auto|scroll)/.test(s.overflowY)) continue;
    if (el.scrollHeight <= el.clientHeight + 1) continue;
    // A scroller that carries the screen's own title is the screen scrolling.
    // The title says so itself — the two chrome components mark theirs — so a
    // big figure inside a body (an amount, a count) is not mistaken for one.
    const carriesTitle = el.querySelector('#screen-title, #sheet-title') !== null;
    if (carriesTitle) {
      findings.push({
        check: 'screen-scrolls',
        detail: 'a scroller holds the title — ' + el.scrollHeight + ' in ' + el.clientHeight,
        where: label(el),
      });
    }
  }

  // ---- E6 · a result never sits on a fill of its own colour ---------------
  //
  // design/handoff-E6: the green and the red sit ONLY on the figures. A washed
  // row says a second time, in a colour that has to survive a phone at arm's
  // length in bad light, what the sign in front of the number said first — and
  // it makes the row an object, when E6's whole point is that no row on a
  // settled night is emphasised over another. Seven rows in two colours are a
  // ranking the column of signed figures had already given.
  //
  // ANCHORED ON THE FIGURE, not on a colour name, so it holds whatever the
  // next wash gets called: find every signed amount in the app, walk up the
  // row that holds it, and fail if anything on the way there is painted a
  // tint. A tint is a background with an alpha strictly between 0 and 1 — an
  // opaque fill is a level of the surface ladder, and check 8 above already
  // has an opinion about those.
  //
  // It is deliberately not scoped to the results screens. The fill was on four
  // of them and the rule is about what a signed figure may sit on, wherever
  // one is drawn.
  //
  // ONE EXCEPTION, BY NAME AND BY THEME. E6-row-formula.md, cut 31 August,
  // puts the fill back on an E6 player row IN THE DARK THEME ONLY: at 13% on
  // #0A0A0B the wash reads as a band rather than as emphasis, which is the
  // thing B23 was about. The bright theme has no such alpha and keeps the
  // hairlines, so the rule still holds there — and it holds in dark for every
  // signed figure that is not one of these rows.
  //
  // Anchored on the row's own testID and on prefers-color-scheme, so a fill
  // that leaks into the bright theme is still a finding, and so is a tint on
  // anything that is not this row.
  //
  // NO BACKTICKS ANYWHERE IN HERE. This whole block is a template literal
  // handed to page.evaluate, and one backtick in a comment ends the string
  // several hundred lines early — which is a syntax error in a file the gate
  // runs before it runs anything else.
  const darkRowAllowed = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const SIGNED = /^[+\\u2212]\\$[\\d,]/;
  for (const el of all) {
    if (!SIGNED.test((el.textContent || '').trim())) continue;
    // The leaf holding the figure, not every ancestor that contains it.
    if ([...el.children].some((c) => SIGNED.test((c.textContent || '').trim()))) continue;
    for (let n = el.parentElement; n !== null; n = n.parentElement) {
      const r = n.getBoundingClientRect();
      // Past the width of the list this is no longer the row, it is the screen.
      if (r.width >= window.innerWidth - 8) break;
      if (darkRowAllowed && n.getAttribute('data-testid') === 'e6-row') break;
      // A SECOND EXCEPTION, AND IT IS AN OBJECT RATHER THAN A ROW. The score
      // breakdown handoff of 8 September puts the three spends of a settled row
      // inside a bone tray -- rgba(217,211,196,.09), the offTableWash token,
      // which has meant money leaving the table in this app since long before
      // it. The rule above is about a whole player row banded green or red,
      // which is a ranking the column of signed figures had already given; this
      // is a small tinted group INSIDE one row, in a colour that carries no
      // verdict about whether the night went well, and its whole job is to say
      // which of the five figures on the line are the evening rather than the
      // poker. It is allowed in BOTH themes for that reason -- the fill is not
      // emphasis and there is no bright-theme version of it to leak into.
      //
      // Anchored on the tray's own testID, so a wash anywhere else on a row is
      // still a finding.
      if (n.getAttribute('data-testid') === 'spend-tray') break;
      // AND THE SAME OBJECT ON THE PAST SESSION, which the 9 September cut
      // renamed and re-tinted: the itemised spends sit in #15151A rather than a
      // bone wash, which is a neutral fill and even further from the banded
      // result row B23 is about. Same reasoning, same exception, both themes.
      if (n.getAttribute('data-testid') === 'session-spend-group') break;
      // AND MY STATS' PERIOD CARD — the third and, by the same reasoning, the
      // narrowest. B23 is about a LIST of rows banded green and red, where the
      // band re-states a ranking the figures have already given. This is ONE
      // card carrying ONE figure, and it is the win colour at 13% whether the
      // month made money or lost it: it says "here is the answer", not "the
      // answer is good". The sessions-stats handoff draws it that way and says
      // why. A losing month on a green wash is the thing to look at if this is
      // ever reopened.
      //
      // NO BACKTICKS IN THIS BLOCK — see the note above check 9. One in a
      // comment ended the template literal several hundred lines early, which
      // is a syntax error in the file the gate runs first.
      if (n.getAttribute('data-testid') === 'period-card') break;
      const paint = getComputedStyle(n).backgroundColor;
      const c = rgb(paint);
      if (c === null || c.a <= 0 || c.a > 0.99) continue;
      findings.push({
        check: 'tinted-result-row',
        detail: paint + ' behind ' + label(el),
        where: label(n),
        box: { w: px(r.width), h: px(r.height) },
      });
      break;
    }
  }

  return findings;
})()
`;

/**
 * AN AMOUNT FIELD HOLDS THE DIGITS THAT GO IN IT — its own pass, and it has to
 * be its own pass for two reasons.
 *
 * ROOM's figure check cannot see these and never could: it walks elements and
 * reads their own TEXT NODES, and an input has none — its figure is a value
 * attribute — so every amount field in the app fell out of that loop at the
 * first line of it. Thirty-seven screens were checked for a cut-off number and
 * the boxes people actually TYPE numbers into were not among them. B78.
 *
 * And ROOM runs once, on the face a route opens at. The fields this was written
 * for are on the SECOND face: O1d Game details is behind O1's *Change* pill, so
 * a pass that only measures what a URL lands on measures a screen with no money
 * fields on it at all and reports it clean. This one is run twice — before the
 * BEHIND tap and again after it — which is what makes the result mean anything.
 */
const AMOUNTS = `
(() => {
  const px = (v) => Math.round(v * 100) / 100;
  const findings = [];

  // A field's width is COMPUTED rather than grown, because a TextInput does not
  // size to its content, so this is the check that the sum was right. It is
  // asked at the LARGEST the field can be drawn: data-fontcap is the cap the
  // app spreads with cappedFigure, and a field without one has no largest size
  // at all, which is itself the finding — an uncapped figure in a computed box
  // is only a question of how far the reader turns their text up.
  //
  // And it is asked of FOUR DIGITS, not of whatever value is sitting there. The
  // box is for what will be typed into it: a group playing for thousands types
  // 1000 into a field showing 50, and a box measured against the 50 cuts it.
  // Four is what fieldWidth's floor promises; this is what holds the promise.
  for (const el of document.querySelectorAll('[data-testid="amount"]')) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const box = el.clientWidth;
    if (box === 0) continue;
    const name = el.getAttribute('aria-label') || el.value || 'an amount field';

    const cap = el.closest('[data-fontcap]');
    if (cap === null) {
      findings.push({
        check: 'amount-field-uncapped',
        detail: 'no data-fontcap — the digits grow with the reader and the box does not',
        where: name,
      });
      continue;
    }

    const size = (parseFloat(cs.fontSize) || 0) * Number(cap.dataset.fontcap);
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + size + 'px ' + cs.fontFamily;
    /* The widest digit, because tabular figures are all one width but the
       fallback stack a browser lands on is not always tabular. */
    const digit = Math.max(...'0123456789'.split('').map((d) => pen.measureText(d).width));
    const digits = Math.max(4, [...el.value].length);
    const needs = digits * digit;

    if (needs > box + 1) {
      findings.push({
        check: 'amount-field-too-narrow',
        detail:
          digits + ' digits need ' + px(needs) + ' in ' + px(box) +
          ' at \u00d7' + cap.dataset.fontcap,
        where: name,
      });
    }
  }

  return findings;
})()
`;

/**
 * A NAME THAT MUST BE READ WHOLE — B114.
 *
 * ROOM lets words ellipsise, because a truncated name is a nuisance and a
 * truncated number is a lie. A few names are not allowed that: the home grid's
 * tile names are the whole of what a tile says, and "Poker to…" is a
 * destination nobody can name. They carry data-whole, and this measures each
 * one's full text at the LARGEST it can be drawn — its data-fontcap — against
 * its box. No cap is itself the finding: the name grows with the reader and
 * the tile does not.
 */
const WHOLE = `
(() => {
  const px = (v) => Math.round(v * 100) / 100;
  const findings = [];
  for (const el of document.querySelectorAll('[data-whole]')) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || el.clientWidth === 0) continue;
    const name = el.textContent.trim();
    const cap = el.closest('[data-fontcap]');
    if (cap === null) {
      findings.push({ check: 'name-uncapped', detail: 'no data-fontcap — it grows and its box does not', where: name });
      continue;
    }
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' +
      (parseFloat(cs.fontSize) || 0) * Number(cap.dataset.fontcap) + 'px ' + cs.fontFamily;
    pen.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const needs = pen.measureText(name).width;
    if (needs > el.clientWidth + 1) {
      findings.push({
        check: 'name-cut-off',
        detail: 'needs ' + px(needs) + ' in ' + px(el.clientWidth) + ' at \u00d7' + cap.dataset.fontcap,
        where: name,
      });
    }
  }
  return findings;
})()
`;

/**
 * A keyboard, stood in for.
 *
 * The browser raises none, so the one thing that goes wrong when it does —
 * the footer button ending up behind the keys, with no way to reach it but
 * scrolling the whole document — could not be seen here at all. It was found
 * at a table instead, on the sheet that seats a player, where Seat and buy in
 * simply could not be tapped.
 *
 * `visualViewport` is what a real browser shrinks when the keyboard opens, so
 * a fake one that can be shrunk on demand is a faithful stand-in for it. This
 * is NOT the native path — that is `KeyboardAvoidingView` and still a device
 * check — but the app is installed to a home screen and used as a web app,
 * and this is that build.
 */
const KEYBOARD = 336;

const FAKE_VIEWPORT = `({ height, keyboard }) => {
  let h = height;
  const target = new EventTarget();
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    get: () => ({
      get height() { return h; },
      offsetTop: 0,
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
    }),
  });
  window.__raiseKeyboard = () => {
    h = height - keyboard;
    target.dispatchEvent(new Event('resize'));
  };
}`;


/**
 * A SAFE AREA, STOOD UP.
 *
 * The browser reports none, and a sheet's height is measured FROM the inset —
 * so with a zero one the panel's cap lands at 21 instead of 80 and the whole
 * class of bug this pass exists for is invisible. Faking it is not a liberty:
 * it is the only way to ask the question at all outside a phone.
 *
 * `react-native-safe-area-context` on the web appends a hidden, fixed 0 × 0
 * div to the body whose padding is `env(safe-area-inset-*)`, reads its
 * computed padding, and re-reads it on `transitionend`. So: watch for that div
 * going in, paint real padding onto it, and fire the event. Inline padding
 * beats `env()`, and the observer's callback is a microtask — it runs after
 * the provider's synchronous append-listen-read, so the listener is already
 * attached by the time the event is dispatched.
 */
const FAKE_SAFE_AREA = `({ top, bottom }) => {
  const isProbe = (el) =>
    el instanceof HTMLElement &&
    el.style.position === 'fixed' &&
    el.style.visibility === 'hidden' &&
    el.style.transitionProperty === 'padding';

  const paint = (el) => {
    el.style.setProperty('padding-top', top + 'px', 'important');
    el.style.setProperty('padding-bottom', bottom + 'px', 'important');
    // Chromium answers 'webkitTransitionEnd' to the library's feature test;
    // both are dispatched so the stand-in does not rest on that detail.
    for (const name of ['webkitTransitionEnd', 'transitionend'])
      el.dispatchEvent(new Event(name));
  };

  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (isProbe(n)) paint(n);
  }).observe(document, { childList: true, subtree: true });
}`;

/**
 * doc 15 § 4 · the worked examples, and two Androids.
 *
 * The four iPhones and their insets are the handoff's own table. THE HANDOFF
 * NAMES NO ANDROID DEVICE — these two are the platform's numbers, not the
 * design's, and they are here because the rule under test is written against
 * the inset rather than against a screen size, so it should hold at any inset.
 * A Pixel-class phone reports a 24dp status bar and a 24dp gesture bar; the
 * small one is the shortest Android worth drawing for and lands under the
 * 700-point floor, the same as an SE.
 *
 *   [ name, width, height, inset top, inset bottom ]
 */
const DEVICES = [
  ['iPhone SE 3', 375, 667, 20, 0],
  ['iPhone 13 mini', 375, 812, 50, 34],
  ['iPhone 16 / 15 / 14', 393, 852, 59, 34],
  ['iPhone 16 Pro Max', 430, 932, 62, 34],
  ['Android · Pixel-class', 412, 915, 24, 24],
  ['Android · small', 360, 640, 24, 24],
];

/** The sheets, from the `SHEET` list in `app/_layout.tsx`. */
const SHEET_ROUTES = [
  '/player', '/pick', '/log', '/entry', '/seat', '/bill', '/spend', '/bill-rules',
  '/piggy-bank-rules', '/house-rules', '/money-rules', '/rule', '/rounding', '/share',
  '/sign-in', '/member', '/hand-over', '/nudge', '/new-group', '/new-night', '/invite',
  '/end-time', '/currency', '/pass-game', '/late-changes', '/situation', '/table-rules', '/booster',
  '/pick-tool', '/delete-account', '/your-name', '/seat-name',
  '/plan-change', '/promo-code', '/other-account',
];

/**
 * What a sheet's height has to be, and the four ways it goes wrong.
 *
 * The rule, from doc 15 § 3 and § 4.7 and from the boards: a sheet HUGS ITS
 * CONTENT and is anchored to the bottom of the phone, until it reaches a cap
 * at `inset.top + 21` — the 80 that fifteen of the thirty-five drawn sheet
 * states sit at on the 393 × 852 frame. At the cap it stops growing and the
 * body scrolls inside it. Below 700 points of usable height there is no peek
 * at all and every sheet is full-height.
 *
 * The last check is not about height at all but can only be asked here, on
 * the device matrix: on a sheet where an amount is typed on the app's own pad,
 * the pad has to START on screen, so the running figure above it is still
 * there while it is being typed. See B45.
 *
 * `gap` and `floor` are passed in rather than imported: this file is plain
 * node and the tokens are TypeScript. They are asserted against the tokens by
 * `Sheet.geometry.test.ts`, so the two cannot drift apart in silence.
 */
const SHEET = `({ insetTop, insetBottom, gap, floor, keypad }) => {
  const px = (v) => Math.round(v * 10) / 10;
  const panel = document.querySelector('#sheet-root');
  if (panel === null) return { none: true };

  const b = panel.getBoundingClientRect();
  const vh = window.innerHeight;
  const cap = insetTop + gap;
  const usable = vh - insetTop - insetBottom;
  const findings = [];
  const at = 'top ' + px(b.top) + ', ' + px(b.height) + ' tall';

  // ---- the cap · nothing rises into the status bar or the island ---------
  if (b.top < cap - 1) {
    findings.push({
      check: 'sheet-above-its-cap',
      detail:
        px(b.top) + ' is ' + px(cap - b.top) + ' above the cap of ' + cap +
        (b.top < insetTop
          ? ' — and ' + px(insetTop - b.top) + ' of it is under the status bar'
          : ''),
    });
  }

  // ---- § 4.7 · a short phone gives up the peek ---------------------------
  if (usable < floor && b.top > cap + 1) {
    findings.push({
      check: 'sheet-not-full-height',
      detail:
        'usable ' + usable + ' is under ' + floor + ', so this should sit at ' +
        cap + ' — it sits at ' + px(b.top),
    });
  }

  // ---- anchored to the foot of the phone ---------------------------------
  if (Math.abs(vh - b.bottom) > 1) {
    findings.push({
      check: 'sheet-not-anchored',
      detail: 'ends at ' + px(b.bottom) + ', the screen ends at ' + vh,
    });
  }

  // ---- the primary action stays inside the panel -------------------------
  //
  // The footer is the point of a sheet. When the panel is capped and the body
  // does not yield, this is where it shows: the button is drawn past the
  // panel's own bottom edge, off the glass, with nothing to scroll to reach
  // it. That is the bug flexShrink was added for and this is its regression.
  const foot = document.querySelector('#sheet-footer');
  if (foot !== null) {
    const f = foot.getBoundingClientRect();
    if (f.bottom > b.bottom + 1 || f.top < b.top - 1) {
      findings.push({
        check: 'sheet-footer-outside-the-panel',
        detail: px(f.top) + '…' + px(f.bottom) + ' in a panel of ' + px(b.top) + '…' + px(b.bottom),
      });
    }
  }

  // ---- no words against the side of the sheet ----------------------------
  //
  // B142. /delete-account's body had no side padding, so every line of it ran
  // from x = 0 — on a phone the first letter sat on the glass's curve, under a
  // title and a button that both had their 20. Nothing clips and nothing
  // overflows, so no check above could see it. A line of text inside the panel
  // starts at least 8 in from either side of it; 8 is under every gutter the
  // app draws and over the zero this fault produces.
  // The words themselves are measured, not the element: a sheet's subtitle is
  // a full-width Text with its own padding, and its box touches both sides
  // while its words sit 20 in.
  const GUTTER = 8;
  const walk = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
    if (n.textContent.trim() === '') continue;
    const s = getComputedStyle(n.parentElement);
    if (s.visibility === 'hidden' || s.opacity === '0') continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const hit = [...range.getClientRects()].find(
      (r) => r.width > 0 && r.bottom > b.top && r.top < b.bottom &&
        (r.left < b.left + GUTTER || r.right > b.right - GUTTER),
    );
    if (hit !== undefined) {
      findings.push({
        check: 'sheet-text-against-the-edge',
        detail: px(hit.left - b.left) + ' from the left, ' + px(b.right - hit.right) + ' from the right — "' +
          n.textContent.trim().slice(0, 40) + '"',
      });
      break;
    }
  }

  // ---- at the cap, the body scrolls --------------------------------------
  //
  // "A sheet never scrolls as a whole; only the body scrolls." A capped panel
  // with content taller than it and no scroller is content nobody can read.
  const bodies = [...panel.querySelectorAll('*')].filter((el) =>
    /(auto|scroll)/.test(getComputedStyle(el).overflowY),
  );
  const overflowing = [...panel.querySelectorAll('*')].some((el) => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && (r.bottom > b.bottom + 1 || r.top < b.top - 1);
  });
  if (overflowing && !bodies.some((el) => el.scrollHeight > el.clientHeight + 1)) {
    findings.push({
      check: 'sheet-content-unreachable',
      detail: 'something is drawn outside the panel and nothing inside it scrolls',
    });
  }

  // ---- the figure and the pad it types into are on screen together -------
  //
  // B45. /spend drew the figure, then the note, then eight chips naming
  // everybody at the table, and only then the pad — 343 points below the
  // figure. On the reference phone you could see the figure or the whole pad
  // and never both; on a 360 × 640 Android the pad was not on screen at all
  // when the sheet opened, and the host typed the amount blind. That is the
  // one thing Keypad.tsx says the app's own pad exists to prevent, and
  // nothing in this file could see it: the panel was the right height, the
  // footer was inside it, the body scrolled, every check passed.
  //
  // ONE MEASUREMENT COVERS BOTH HALVES. A sheet opens unscrolled, so anything
  // above the pad is on screen whenever the pad's own top is — which makes
  // "the figure is still visible" and "the pad has started" the same question,
  // asked of the pad.
  //
  // 40 points, against a key row of 57: the rule is that a usable row of keys
  // is showing, not that a hairline of one is. /log clears it by about 100
  // on every phone in the matrix and /share by 59 on the tightest — which is
  // close, and is the real state of that screen rather than a slack threshold.
  if (keypad) {
    const del = panel.querySelector('[aria-label="Delete"]');
    const pad = del === null ? null : del.parentElement;
    const scroller = bodies[0] ?? null;
    if (pad !== null && scroller !== null) {
      const p = pad.getBoundingClientRect();
      const s = scroller.getBoundingClientRect();
      const room = px(s.bottom - p.top);
      if (room < 40) {
        findings.push({
          check: 'pad-below-the-fold',
          detail:
            'the pad starts at ' + px(p.top) + ' and the body ends at ' + px(s.bottom) +
            ' — ' + (room <= 0 ? 'none of it' : room + ' points of it') +
            ' is on screen without scrolling the figure away',
        });
      }
    }
  }

  return { none: false, at, cap, usable, top: px(b.top), height: px(b.height), findings };
}`;

const browser = await chromium.launch(launchOptions());
const routes = asked.length > 0 ? asked : ROUTES;
let failures = 0;
const tally = new Map();

for (const WIDTH of sheetsOnly ? [] : WIDTHS) {
  for (const route of routes) {
    for (const scheme of ['dark', 'light']) {
      const ctx = await browser.newContext({
        viewport: { width: WIDTH, height: HEIGHT },
        colorScheme: scheme,
      });
      const page = await ctx.newPage();
      // One argument only — Playwright passes a single value through.
      await page.addInitScript(eval(`(${FAKE_VIEWPORT})`), { height: HEIGHT, keyboard: KEYBOARD });
      let findings = [];
      try {
        await page.goto(urlOf(route), { waitUntil: 'networkidle' });
        await page.waitForTimeout(450);
        findings = await page.evaluate(ROOM);
        /* The money fields on the face this route opens at — see AMOUNTS. */
        findings.push(...(await page.evaluate(AMOUNTS)));
        /* The names that may not ellipsise — see WHOLE. */
        findings.push(...(await page.evaluate(WHOLE)));

        /*
         * The head, for the screens that have asked for a moving one — see
         * HEAD_SCROLLS. The room pass flags any scroller carrying the title;
         * here that finding is dropped for a route that asked for it, and the
         * opposite is asserted in its place, so the behaviour cannot quietly
         * stop working either.
         */
        const wanted = HEAD_SCROLLS[route];
        if (wanted !== undefined) {
          findings = findings.filter(
            (f) =>
              f.check !== 'screen-scrolls' ||
              !String(f.detail).startsWith('a scroller holds the title'),
          );
        }
        {
          const head = await page.evaluate(HEAD_PROBE);
          const titleShould = wanted === 'all';
          if (head.title !== null && head.title !== titleShould) {
            findings.push({
              check: 'head-scroll',
              detail: titleShould
                ? 'this screen asks for a scrolling title and its title is pinned'
                : 'the title is inside a scroller and this screen never asked for that',
              where: route,
            });
          }
          // A screen with no meta line has nothing to say here.
          const metaShould = wanted !== undefined;
          if (head.meta !== null && head.meta !== metaShould) {
            findings.push({
              check: 'head-scroll',
              detail: metaShould
                ? 'the line under the title is pinned and this screen asks for it to scroll'
                : 'the line under the title scrolls and this screen never asked for that',
              where: route,
            });
          }
        }

        /*
         * The rows the board draws, still on the screen — see DRAWN.
         *
         * CASE-INSENSITIVE, because `innerText` is what the reader sees and a
         * section label is uppercased by the stylesheet rather than by the
         * string. The map is written in the board's own casing — "Still
         * seated" is what the artboard says — and matching literally made the
         * first two entries after O1 red on a screen that was drawing them
         * perfectly. This check asks whether a row is THERE; whether it is
         * cased and weighted as drawn is what `ui-check.mjs` measures.
         */
        for (const word of DRAWN[route] ?? []) {
          const seen = await page.evaluate(
            (w) => (document.body.innerText || '').toLowerCase().includes(w.toLowerCase()),
            word,
          );
          if (!seen) {
            findings.push({
              check: 'drawn-row-missing',
              detail: `the board draws “${word}” and the screen does not`,
              where: route,
            });
          }
        }

        /* Rows a decision put there that no board draws — see DECIDED. */
        for (const word of DECIDED[route] ?? []) {
          const seen = await page.evaluate(
            (w) => (document.body.innerText || '').toLowerCase().includes(w.toLowerCase()),
            word,
          );
          if (!seen) {
            findings.push({
              check: 'decided-row-missing',
              detail: `a decision put “${word}” on this screen and it is not there`,
              where: route,
            });
          }
        }

        /*
         * The rows behind a control — see BEHIND. Last of the copy checks,
         * because the tap is what everything after it then measures.
         */
        const behind = BEHIND[route];
        if (behind !== undefined) {
          const opener = page.getByText(behind.tap, { exact: true }).first();
          if ((await opener.count()) === 0) {
            findings.push({
              check: 'second-face-unreachable',
              detail: `nothing here says “${behind.tap}”, so the rows behind it cannot be reached`,
              where: route,
            });
          } else {
            await opener.click();
            await page.waitForTimeout(350);
            /*
             * AND THE MONEY FIELDS BEHIND IT. O1d's card is the reason AMOUNTS
             * exists: three of the four fields in this app that a host types a
             * buy-in or a blind into are on this second face, and nothing
             * measured them until the tap above was followed by a measurement.
             */
            findings.push(
              ...(await page.evaluate(AMOUNTS)).map((f) => ({
                ...f,
                where: f.where + ' \u00b7 behind ' + behind.tap,
              })),
            );
            for (const word of behind.rows) {
              const seen = await page.evaluate(
                (w) => (document.body.innerText || '').toLowerCase().includes(w.toLowerCase()),
                word,
              );
              if (!seen) {
                findings.push({
                  check: 'behind-row-missing',
                  detail: `“${behind.tap}” opens a screen the board draws “${word}” on, and it is not there`,
                  where: route,
                });
              }
            }
          }
        }

        /*
         * WHICH BUILD THE PHONE IS RUNNING, at the foot of Settings — B63.
         *
         * Not a `DECIDED` string, because there is no string: the stamp is a
         * commit and a time, and what has to hold is that the BUNDLER put them
         * there. It is checked rather than trusted because the first attempt at
         * this line failed in exactly the way nothing could see — the value
         * went in `app.config.js`'s `extra`, `expo export --platform web`
         * embeds app.json and not the evaluated config, and the row rendered
         * nothing at all on the one build a person can actually look at.
         *
         * `unknown` is the other half of the same fault: the row is there, the
         * mechanism ran, and it had no commit to put in it. Both are findings,
         * because a build stamp that cannot name a build is worse than none —
         * it answers the question wrongly instead of not answering it.
         */
        /*
         * WHERE THE BOOK LIVES, at the top of Settings' Account section — B90.
         *
         * One row answers a question that used to be spread over three, and
         * the reason it is checked HERE rather than only in
         * `accountLine.test.ts` is that the unit test proves the string and
         * says nothing about whether the row reached a phone. The states this
         * screen can be in on a built, signed-out export are few — this is the
         * not-configured one — but "the status row rendered something" is the
         * property that has to survive every edit to the section around it.
         *
         * `unknown` is a finding for the same reason it is on the build stamp
         * below: a status line that cannot name the state is worse than none,
         * and `Signed in as unknown` is exactly the string B91 was about.
         */
        if (route === '/settings') {
          const account = await page.evaluate(() => {
            const el = document.querySelector('[data-testid="account-line"]');
            return el === null ? null : (el.textContent || '').trim();
          });
          if (account === null || account === '') {
            findings.push({
              check: 'account-line-missing',
              detail: 'Settings does not say where the book lives — see src/lib/accountLine.ts',
              where: route,
            });
          } else if (/unknown/i.test(account)) {
            findings.push({
              check: 'account-line-unknown',
              detail: `Settings says “${account}” about an account it cannot name — B91`,
              where: route,
            });
          }
        }

        if (route === '/settings') {
          const stamp = await page.evaluate(() => {
            const el = document.querySelector('[data-testid="build-stamp"]');
            return el === null ? null : (el.textContent || '').trim();
          });
          if (stamp === null || stamp === '') {
            findings.push({
              check: 'build-stamp-missing',
              detail: 'Settings does not say which build this is — see scripts/build-stamp.mjs',
              where: route,
            });
          } else if (/unknown/i.test(stamp)) {
            findings.push({
              check: 'build-stamp-unknown',
              detail: `Settings says “${stamp}” — the bundler had no commit to inline`,
              where: route,
            });
          }
        }

        /* Words a decision has removed — see GONE. Every route, every time. */
        for (const word of GONE) {
          const seen = await page.evaluate(
            (w) => (document.body.innerText || '').toLowerCase().includes(w.toLowerCase()),
            word,
          );
          if (seen) {
            findings.push({
              check: 'removed-copy-still-here',
              detail: `“${word}” was taken out of the app and this screen still says it`,
              where: route,
            });
          }
        }

        /* An amount screen with no pad is a figure nobody can change — KEYPAD. */
        if (KEYPAD.includes(route)) {
          const pads = await page.getByLabel('Delete').count();
          if (pads === 0) {
            findings.push({
              check: 'keypad-missing',
              detail: 'an amount is typed here and there is no keypad to type it on',
              where: route,
            });
          }
        }

        // A8 · the footer rises with the keyboard and is never covered.
        const hasField = (await page.locator('input, textarea').count()) > 0;
        if (hasField) {
          await page.evaluate(() => window.__raiseKeyboard());
          await page.waitForTimeout(350);
          const covered = await page.evaluate((keys) => {
            const foot = document.querySelector('#sheet-footer');
            if (foot === null) return null;
            const r = foot.getBoundingClientRect();
            const top = window.innerHeight - keys;
            return r.bottom > top + 1 ? { bottom: Math.round(r.bottom), top } : null;
          }, KEYBOARD);
          if (covered !== null) {
            findings.push({
              check: 'footer-under-keyboard',
              detail: `ends at ${covered.bottom}, the keyboard starts at ${covered.top}`,
              where: route,
            });
          }
        }
      } catch (e) {
        findings = [{ check: 'did-not-render', detail: String(e).split('\n')[0], where: route }];
      }

      if (findings.length > 0) {
        failures += findings.length;
        console.log(`\n${route} · ${scheme} · ${WIDTH} wide`);
        for (const f of findings) {
          tally.set(f.check, (tally.get(f.check) ?? 0) + 1);
          const box = f.box === undefined ? '' : ` ${JSON.stringify(f.box)}`;
          console.log(`  ${f.check.padEnd(24)} ${f.detail}${verbose ? box : ''}  — “${f.where}”`);
        }
      } else if (verbose) {
        console.log(`${route} · ${scheme} · ${WIDTH} wide  ok`);
      }
      await ctx.close();
    }
  }
}

if (!sheetsOnly) {
  console.log('\n' + '─'.repeat(64));
  const sizes = WIDTHS.map((w) => `${w} × ${HEIGHT}`).join(' and ');
  if (failures === 0) {
    console.log(`clean · ${routes.length} routes × 2 themes at ${sizes}`);
  } else {
    console.log(`${failures} findings at ${sizes}`);
    for (const [check, n] of [...tally].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${String(n).padStart(4)}  ${check}`);
    }
  }
  console.log(
    'not measurable here: safe-area checks (2, 5, 10), where the footer sits with the keyboard up (7), the boards (3).',
  );
}

// ---- pass two · sheet geometry across the device matrix -------------------
const sheetRoutes = asked.length > 0 ? asked.filter((r) => SHEET_ROUTES.includes(r)) : SHEET_ROUTES;
let sheetFailures = 0;
const sheetTally = new Map();

if (sheetRoutes.length > 0) {
  console.log('\n' + '═'.repeat(64));
  console.log('sheet geometry · doc 15 § 3 and § 4.7');
  console.log(
    `a sheet hugs its content and stops at inset.top + ${SHEET_GAP}; under ` +
      `${SHEET_FULL_HEIGHT_BELOW} points of usable height it is full-height.`,
  );

  for (const [name, w, h, top, bottom] of DEVICES) {
    const usable = h - top - bottom;
    console.log(
      `\n${name} · ${w} × ${h} · insets ${top}/${bottom} · usable ${usable} · ` +
        `cap ${top + SHEET_GAP}${usable < SHEET_FULL_HEIGHT_BELOW ? ' · all full-height' : ''}`,
    );
    for (const route of sheetRoutes) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark' });
      const page = await ctx.newPage();
      await page.addInitScript(eval(`(${FAKE_SAFE_AREA})`), { top, bottom });
      let m = null;
      try {
        await page.goto(urlOf(route), { waitUntil: 'networkidle' });
        await page.waitForTimeout(450);
        m = await page.evaluate(eval(`(${SHEET})`), {
          insetTop: top,
          insetBottom: bottom,
          gap: SHEET_GAP,
          floor: SHEET_FULL_HEIGHT_BELOW,
          // The pad check below only asks its question of a screen that types
          // an amount on one — the same three the route pass holds to A8.
          keypad: KEYPAD.includes(route),
        });
      } catch (e) {
        m = { error: String(e).split('\n')[0] };
      }
      await ctx.close();

      if (m === null || m.error !== undefined) {
        console.log(`  ${route.padEnd(20)} did not render — ${m?.error ?? '?'}`);
        continue;
      }
      if (m.none) {
        // Not every route in the list draws a sheet cold: some need a night the
        // web build has no database for and render an empty push instead.
        if (verbose) console.log(`  ${route.padEnd(20)} no sheet on this route`);
        continue;
      }
      if (m.findings.length === 0) {
        if (verbose) console.log(`  ${route.padEnd(20)} ${m.at}  ok`);
        continue;
      }
      sheetFailures += m.findings.length;
      console.log(`  ${route.padEnd(20)} ${m.at}`);
      for (const f of m.findings) {
        sheetTally.set(f.check, (sheetTally.get(f.check) ?? 0) + 1);
        console.log(`      ${f.check.padEnd(30)} ${f.detail}`);
      }
    }
  }

  console.log('\n' + '─'.repeat(64));
  if (sheetFailures === 0) {
    console.log(
      `sheets clean · ${sheetRoutes.length} routes × ${DEVICES.length} devices`,
    );
  } else {
    console.log(`${sheetFailures} sheet findings across ${DEVICES.length} devices`);
    for (const [check, n] of [...sheetTally].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${String(n).padStart(4)}  ${check}`);
    }
  }
}

await browser.close();
process.exit(failures + sheetFailures > 0 ? 1 : 0);
