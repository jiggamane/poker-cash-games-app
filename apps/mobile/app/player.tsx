import { useMemo, useRef, useState, type ReactNode } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from '../src/components/Text';
import {
  nightScore,
  resolveLedger,
  settle,
  workingRows,
  type EffectiveEntry,
  type Money,
} from '@poker-club/core';
import { formatMoney, formatSigned, formatSignedToFit } from '../src/lib/money';
import { Button } from '../src/components/Button';
import { Card, SectionLabel } from '../src/components/Card';
import { announceRebuy } from '../src/components/rebuyAnnouncement';
import { FreshEntryWash } from '../src/components/RebuyConfirmation';
import { Sheet } from '../src/components/Sheet';
import { moneyColor, useTheme } from '../src/design/useTheme';
import { cappedFigure } from '../src/design/tokens';
import { z } from '../src/design/scale';
import {
  lastRebuyAmount,
  rebuy as writeRebuy,
  settlementOf,
  standingOf,
  useNight,
} from '../src/lib/nightStore';
import { usePending } from '../src/lib/pending';

/**
 * The player card — T2 at the table, T4 cashed out. 08-tonight-home.md.
 *
 * This is where the night's history lives now: there is no feed anywhere in
 * the app, so every entry with its timestamp hangs off the person it happened
 * to. Oldest first, because you read a person's night forwards.
 *
 * COUNTED IS AN EM DASH until their chips are counted, and that is the point of
 * the screen. While a game runs nobody's result exists — only what they have
 * put in — and a page showing a running "net" would be inventing a number out
 * of chips nobody has looked at.
 *
 * The two secondaries are NOT red. Cashing out is a normal, expected act; only
 * ending the night is destructive, and that lives behind a hold in the dock.
 *
 * N12 — CORRECTED AND VOIDED ROWS. The ledger is append-only and the list says
 * so: a corrected entry keeps its place, struck through and at the amount it
 * was written at, and the correction is its own row underneath naming what it
 * replaces. Nothing is edited and nothing disappears, because five people are
 * relying on this record and a figure that can silently change is not a record.
 * The totals in the card above come from the engine, which counts the
 * correction only.
 *
 * N11 — QUEUED. A row still in the outbox is marked. It is written down and it
 * is already in the figures; what has not happened is the rest of the table
 * seeing it.
 */
export default function PlayerCard() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const night = useNight();

  const ledger = useMemo(() => (night === null ? null : resolveLedger(night.entries)), [night]);
  /*
   * THE SETTLEMENT, AND ONLY ONCE THE BOOK IS CLOSED.
   *
   * A night still being played has no answer to what the rules took — the bill
   * is not in, nobody is counted, and `settle()` refuses a count that does not
   * balance, which is the close gate doing its job. So this is null all evening
   * and the card is exactly what it has always been; it fills in at the moment
   * the night is settled, which is also the moment this card became reachable
   * from E6.
   *
   * The same `settlementInput` every other screen settles from, so the figures
   * here cannot disagree with the row that was tapped to get here.
   */
  const nightSettlement = useMemo(() => {
    if (night === null || night.status !== 'settled') return null;
    try {
      return settlementOf(night);
    } catch {
      return null;
    }
  }, [night]);
  const pending = usePending(night?.sessionId);
  /* Only against a double write while one is in flight. Two deliberate taps
     are two deliberate rebuys, and the ledger should have both — that is what
     the bar's "· 2 entries" is for. */
  const [writing, setWriting] = useState(false);
  /* The sheet leaves once, however many times the button is tapped while it
     is leaving. `router.back()` twice would take Tonight with it. */
  const leaving = useRef(false);

  if (night === null || ledger === null) {
    return <Sheet title="Player">{null}</Sheet>;
  }

  const player = night.players.find((p) => p.id === id);
  if (player === undefined) {
    return (
      <Sheet title="Player">
        <View style={styles.body}>
          <Text style={[styles.note, { color: t.muted }]}>Nobody by that name tonight.</Text>
        </View>
      </Sheet>
    );
  }

  const standing = standingOf(night, ledger, player.id);
  const inFor = (standing?.boughtIn ?? 0) as Money;
  const seated = standing?.atTable === true;

  const mine = ledger.entries.filter((e) => e.playerId === player.id);
  /*
   * WHAT THEY PUT ON THE TABLE FOR EVERYONE — the pizza, the beers, the taxi.
   *
   * A spend carries a PAYER, not a player, so none of it was on this card:
   * somebody who fronted the whole bar tab had a night's worth of entries with
   * their own money nowhere in it, and the only place it appeared was a total
   * on the deductions screen. It belongs here — it is a movement of their money
   * on this night, which is what this list is — and it is kept out of `mine`
   * above so that "since 20:40" still means when they sat down and a correction
   * still opens the last thing they were charged for.
   */
  const fronted = ledger.entries.filter((e) => e.type === 'expense' && e.payerId === player.id);

  /*
   * THE STACK THE HOST COUNTED, which is not in the ledger and is still the
   * biggest thing that happened to their money — B26.
   *
   * A cash-out during play is an entry, so the one person who left early had a
   * row saying where their chips went. Everybody counted at the close had
   * none: the count lives in `night.finalCounts`, a map E2 fills in, and this
   * list only ever read the ledger. So the card said COUNTED $2,480 and the
   * column under it added up to a $500 buy-in, which is the one arithmetic a
   * player actually does on this screen.
   *
   * Only for somebody still seated: a player who cashed out is off the
   * count-up list by then, and their row is already here.
   *
   * ITS TIME IS THE NIGHT'S END, AND E6 ALREADY DECIDED WHERE THAT COMES FROM
   * — `endedAt` when the night has one, and otherwise the last entry's own
   * stamp, which is the moment the last chip moved. `settled.tsx`'s `metaLine`
   * is the same fallback for the same reason, and this card is opened off that
   * row: two screens read one after the other may not put the end of the same
   * night at two different times.
   */
  const countedStack = seated ? night.finalCounts.get(player.id) : undefined;
  const rows = entryRows(mine, fronted, night, pending.ids, countedStack, closedAt(night));
  const first = mine[0];
  const lastOut = [...mine].reverse().find((e) => e.type === 'cashout');

  /*
   * The rules, once they have run — one row per charge and per reimbursement,
   * in the order the night applied them, and the position they add up to.
   *
   * `workingRows` is the engine's, and its first three rows are In, Out and
   * Result, which the card above already carries at four times the size. What
   * is left is the part the card cannot show: what came off, what came back,
   * and where that leaves them.
   */
  const settlement = nightSettlement?.players.find((p) => p.playerId === player.id) ?? null;
  const allWorking =
    nightSettlement === null ? [] : workingRows(nightSettlement, night.rules, player.id);
  const working = allWorking.filter(
    (r) => r.kind === 'charge' || r.kind === 'credit' || r.kind === 'rounding',
  );

  /*
   * THE FLOAT IS BELOW THE LINE, not in it — B27, and the same split E6 makes
   * two screens away. Somebody who holds the piggy bank ends the night with the
   * room's $126 in their pocket, and the engine is right to put it in
   * `finalPosition`, because the transfers really do have to move it. It is
   * still not what their night came to, and a card that totals it into "Their
   * night" tells the one person at the table who cannot check it that they won
   * money they did not win.
   *
   * So the rows above the total are what happened to their own money, the
   * total is `nightScore`'s `score`, and what they are carrying home for
   * everybody else is its own line underneath. The two together are still
   * `finalPosition` exactly — `nightScore` divides that figure and never
   * restates it.
   */
  const holding = allWorking.filter((r) => r.kind === 'holding');
  /* Zero where there is no settlement, which is also the only case the block
     below is not drawn in — so the fallback is never the figure on screen. */
  const theirNight =
    nightSettlement === null ? (0 as Money) : nightScore(nightSettlement, player.id).score;

  /*
   * What they have taken off the table: their cash-outs, plus the count in
   * front of them if the host has already counted it. Nothing at all until one
   * of those exists.
   */
  const counted = seated
    ? countedStack === undefined
      ? undefined
      : ((countedStack + (standing?.cashedOut ?? 0)) as Money)
    : standing?.played === true
      ? ((standing.cashedOut ?? 0) as Money)
      : undefined;

  const result = counted === undefined ? undefined : ((counted - inFor) as Money);

  const rebuy = lastRebuyAmount(ledger, player.id);

  /*
   * THE QUICK REBUY COMMITS HERE, ON A TAP, without an amount screen in the way.
   *
   * The figure is already resolved — it is this player's own last rebuy — so
   * the screen the amount sheet would have shown would only be asking the host
   * to confirm a number they can already read on the button.
   *
   * THE ENTRY IS WRITTEN ON THE TAP AND NOTHING WAITS ON AN ANIMATION. Kill
   * the app while the sheet is still sliding away and the rebuy is in the
   * ledger, because it was in the ledger before anything moved. The write is
   * awaited before the announcement for the same reason it always was: the
   * store is the only place the figures come from, and an announcement posted
   * a frame early would be describing money that is not there yet.
   *
   * AND THE CONFIRMATION IS ON TONIGHT NOW, not in this sheet — the rebuy
   * handoff, Part 1, board `RB-E Table total`. What used to happen here was
   * that the button under the thumb became a status and drained a sweep across
   * itself for 1.1s while the sheet dismissed (`Handoff.tsx`, deleted). It
   * confirmed the act on the screen that was leaving, which left the figure it
   * moved — the largest type in the app — changing behind a panel nobody was
   * looking at. So this hands the sheet straight back and the table says what
   * happened: `+$500` beside *On the table*, `+$500` on the player's row, and a
   * bar above the dock holding Undo for two seconds.
   * `src/components/RebuyConfirmation.tsx` is all three and carries the timing.
   *
   * ⚠ THE HOLD IS GONE, AND THAT REVERSES A DECISION MADE ON 3 SEPTEMBER.
   * `HoldButton`'s own note says why it was there — "a tap is too cheap" for a
   * write that lands on five people's money with nothing between the thumb and
   * the ledger. The handoff draws this button as a tap and answers the same
   * worry from the other end: Undo is live for two seconds after the write, and
   * a reversal of a rebuy that happened beats a barrier in front of one that
   * has not. It is also what makes the handoff's rapid-tap rule possible at
   * all — two 1s holds do not fit inside a 2s bar. `docs/screens.md` carries
   * it, because a gesture is exactly the kind of thing a later session puts
   * back while fixing something else.
   *
   * ⚠ NO HAPTIC. The handoff asks for a success haptic on the tap and this app
   * has no haptics anywhere: `expo-haptics` is not a dependency, and
   * `apps/mobile/AGENTS.md` pins every version to SDK 54's own manifest and
   * forbids adding one on the side. Flagged rather than faked with
   * `Vibration`, which is a buzz and not a success.
   *
   * ⚠ A FAILED WRITE IS NOT DRAWN, and is not invented here. Nothing is
   * announced and the sheet stays put, which is what this screen has always
   * done with one — the row simply is not there. Copy for it is a thing to ask
   * for.
   */
  /* Both captured before the async hop: the announcement is made after an
     await, and `player` is a lookup into a store that has moved on by then. */
  const playerId = player.id;
  const playerName = player.name;

  async function quickRebuy() {
    if (writing) return;
    setWriting(true);
    try {
      const entryId = await writeRebuy(playerId, rebuy);
      announceRebuy({ playerId, name: playerName, amount: rebuy, entryId });
      /* One way out, and it is `router.back()` rather than a route by name so
         it cannot land somewhere the sheet's own close does not. A second tap
         while the sheet is leaving still writes its rebuy — the bar collapses
         the two — but it does not pop a second screen. */
      if (!leaving.current) {
        leaving.current = true;
        router.back();
      }
    } finally {
      setWriting(false);
    }
  }

  /*
   * A CLOSED BOOK HAS NO CONTROLS ON IT.
   *
   * This card is reachable from E6 now, weeks after the night ended, and the
   * two buttons below it would offer are a rebuy into a game nobody is playing
   * and a correction to a settlement everybody has already been paid on.
   * `settle()` recomputes from the ledger every time it is read, so a
   * correction here would silently move a figure five people agreed on. One
   * way out, and it is the door.
   *
   * And a night another phone is recording is read here, never written: the
   * same one way out. See `hold.ts`.
   */
  const readOnly = nightSettlement !== null || night.hold === 'away';

  /*
   * THE THREE FIGURES, WRITTEN IN FULL — the owner, 22 November, on the full
   * board (`player-out`): "use auto size down for the values once they near
   * collision". They are never abbreviated any more; the row steps down
   * together to the size the longest of them fits, 26 to a floor of 18, so the
   * three stay one size. This reverses the 20 September exemption that marked
   * them `$2.1k` past a thousand (`docs/screens.md`): a figure in full at 20
   * points reads as money where `8.5k` at 28 read as a count of something.
   *
   * The size is the board's own rule (`40-during-the-game.mjs`, `fitSize`),
   * worked out from the longest string, so the row is one size on every
   * platform. `adjustsFontSizeToFit` under it is the native safety net for a
   * reader's text turned up past what the rule budgeted for, and the row still
   * wraps a third that will not fit rather than clipping it (B99).
   */
  const figures: { label: string; value: string; color: string; align: 'start' | 'middle' | 'end' }[] = [
    { label: 'In for', value: formatMoney(inFor), color: t.text, align: 'start' },
    {
      label: 'Counted',
      value: counted === undefined ? '—' : formatMoney(counted),
      color: counted === undefined ? t.dim : t.text,
      align: 'middle',
    },
    ...(result === undefined
      ? []
      : [{ label: 'Night', value: formatSigned(result), color: moneyColor(t, result), align: 'end' as const }]),
  ];
  const figureSize = z(fitSize(figures.map((f) => f.value), figures.length === 3 ? 3 : 2));

  return (
    <Sheet
      title={player.name}
      badge={
        standing?.played !== true
          ? 'on the roster'
          : seated
            ? /*
               * NOBODY IS SEATED AT A TABLE THAT CLOSED. The badge is the
               * state of the person and it was reading "seated" on a night
               * settled three weeks ago, because seated is what they were when
               * the game stopped. What happened to them is that their chips
               * were counted — the card's own middle figure — so that is what
               * it says once the night is settled.
               *
               * ⚠ NOT DRAWN. T2 and T4 draw a live night only; the word is the
               * card's own COUNTED, lower-cased to match the badges beside it.
               */
              nightSettlement !== null
              ? 'counted'
              : standing.returned
                ? 'back in'
                : 'seated'
            : standing.cashedOut === 0
              ? 'busted out'
              : 'cashed out'
      }
      sub={
        seated
          ? first === undefined
            ? undefined
            : `since ${clock(night.occurredAt[first.id])}`
          : lastOut === undefined
            ? undefined
            : `left ${clock(night.occurredAt[lastOut.id])}`
      }
      /*
       * THE FULL BOARD (`player`, `player-corrected`, approved): Rebuy is the
       * card's one primary, so it is the bar. The amount is M16's: their last
       * rebuy tonight, then tonight's buy-in, then the group default. Where it
       * came from is deliberately not printed anywhere — M17 — so the bar can
       * only show the figure. Other amount is the way to a different one.
       *
       * A TAP, AND THE TABLE ANSWERS FOR IT. See `quickRebuy` above for what
       * the hold was guarding and what took its place.
       */
      bar={
        !readOnly && seated
          ? [{ label: `Rebuy ${formatMoney(rebuy)}`, onPress: () => void quickRebuy() }]
          : undefined
      }
      footer={
        readOnly ? (
          <Button label="Close" variant="secondary" onPress={() => router.back()} />
        ) : seated ? (
          /* The outlined pair, directly above the bar — the board's note. */
          <View style={styles.pair}>
            <Button
              label="Other amount"
              variant="secondary"
              style={styles.half}
              onPress={() =>
                router.push({ pathname: '/log', params: { player: player.id, kind: 'rebuy' } })
              }
            />
            <Button
              label="Cash out"
              variant="secondary"
              style={styles.half}
              onPress={() =>
                router.push({ pathname: '/log', params: { player: player.id, kind: 'cashout' } })
              }
            />
          </View>
        ) : (
          <View style={styles.pair}>
            {/* No primary once they are out, so no bar (`player-out`): the
                sheet ends in its two outlined buttons. Correcting opens the
                newest line, which is the one just written; every other line
                is one tap away in the list above. */}
            <Button
              label="Correct an entry"
              variant="secondary"
              style={styles.half}
              disabled={mine.length === 0}
              onPress={() =>
                router.push({ pathname: '/entry', params: { id: mine[mine.length - 1]!.id } })
              }
            />
            <Button
              label="Back to table"
              variant="secondary"
              style={styles.half}
              onPress={() => router.back()}
            />
          </View>
        )
      }
    >
      <View style={styles.body}>
        <Card pad>
          <View style={styles.summary}>
            {figures.map((f) => (
              <StatPair key={f.label} {...f} size={figureSize} />
            ))}
            {result === undefined && (
              <Text style={[styles.summaryNote, { color: t.muted }]}>
                Net is known once chips are counted
              </Text>
            )}
          </View>
        </Card>

        <SectionLabel text="Entries" quiet />

        {rows.length > 0 && (
          <Card>
            {rows.map((r, i) => (
              /* Read-only once the night is settled, for the reason the footer
                 gives: every row here is a way into a correction, and the book is
                 closed. The row itself is identical either way.

                 NOTHING GUARDS THE SECOND THE SHEET IS LEAVING ANY MORE, and it no
                 longer needs one. While the confirmation lived here the sheet stayed
                 up for 1.1s after the write with every row still live, and a row
                 tapped in that second pushed the correction screen for the sweep to
                 pop straight back off. The rebuy now leaves on the tap, so there is
                 no interval to protect. */
              <PressableOrPlain
                key={r.key}
                press={
                  !readOnly && r.entryId !== undefined
                    ? () => router.push({ pathname: '/entry', params: { id: r.entryId } })
                    : undefined
                }
                style={({ pressed }) => [
                  styles.row,
                  i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: t.hairline },
                  pressed && { opacity: 0.6 },
                ]}
              >
                {/* The row this rebuy wrote, washed green for the same two seconds
                    the tags on Tonight get — and gone with them. Behind the line
                    rather than over it, and identified by the announcement's own
                    `entryIds` rather than by picking the newest rebuy. */}
                <FreshEntryWash entryId={r.entryId} />
                <Text style={[styles.time, { color: t.muted }]}>{clock(r.at)}</Text>
                <View style={styles.entryText}>
                  <View style={styles.entryHead}>
                    <Text
                      style={[
                        styles.entryType,
                        r.struck && styles.struck,
                        { color: r.struck ? t.muted : t.text },
                      ]}
                    >
                      {r.title}
                    </Text>
                    {r.mark !== undefined && (
                      /* The board's small mark: muted on the raised fill, for
                         VOIDED, CORRECTION and QUEUED alike. */
                      <View style={[styles.mark, { backgroundColor: t.raised }]}>
                        <Text style={[styles.markText, { color: t.muted }]}>{r.mark.toUpperCase()}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.provenance, { color: t.muted }]}>{r.sub}</Text>
                </View>
                <Text style={[styles.entryAmount, { color: r.struck ? t.muted : t.text }]} numberOfLines={1}>
                  {formatMoney(r.amount)}
                </Text>
              </PressableOrPlain>
            ))}
          </Card>
        )}

        {rows.length === 0 && (
          <Text style={[styles.note, { color: t.muted }]}>Nothing logged for them yet.</Text>
        )}

        {rows.some((r) => r.mark === 'queued') && (
          <Text style={[styles.note, { color: t.muted }]}>
            A queued entry is written down and safe. It reaches the others when the phone gets a
            signal; nothing is lost and nothing is guessed.
          </Text>
        )}

        {/*
         * WHAT THE RULES TOOK, AND WHERE THAT LEFT THEM — the working.
         *
         * The card at the top is the table's answer: chips in, chips out, and the
         * difference. This is the room's — the bill, the piggy bank, and what
         * came back to whoever fronted the food — and it is the half a player
         * actually argues about a week later. It is drawn only on a settled
         * night, because until the rules have run there is nothing here that is
         * not a guess.
         *
         * X1c's rows, in X1c's order (`working.ts`), on the sheet that survived
         * it. Nothing on this screen adds anything up: the rows are the engine's,
         * the labels come off the night's own rule snapshot — so a night settled
         * under an older bill still names the split it was settled with — and the
         * figure at the foot is `nightScore`'s score, which is what the row on E6
         * says. What the transfers were built from is that plus the float on the
         * line under it, which together are `finalPosition` — see B27 above.
         *
         * ⚠ THREE STRINGS ARE NOT DRAWN, and are flagged rather than passed off
         * as decided copy — the handoff's rule. "After deductions" is E6's own
         * section label with the table dropped off the front of it; "Their night"
         * is the summary card's "Night" in the pronoun the note below already
         * uses; and the empty line is written to the same grammar. No board draws
         * this block on this sheet at all, because no board draws this sheet
         * after a night has been settled — the full board says so in its flags
         * on `player`. So it is set in the look's own parts: a quiet label over
         * a card, the total under a hairline.
         */}
        {settlement !== null && (
          <>
            <SectionLabel text="After deductions" quiet />
            <Card pad>
              <View style={styles.after}>
                {working.map((r) => (
                  <View key={r.key} style={styles.afterRow}>
                    <Text style={[styles.afterLabel, { color: t.text }]} numberOfLines={2}>
                      {r.label}
                    </Text>
                    {/* MARKED, with the rest of this sheet. The block is a
                        working and `Their night` is what it comes to, but a
                        sheet that marks its headline figures and not its
                        receipt rows is a sheet drawn two ways. */}
                    <Text
                      style={[styles.afterValue, { color: r.offTable ? t.offTable : t.text }]}
                      numberOfLines={1}
                      {...cappedFigure}
                    >
                      {formatSignedToFit(r.amount, AFTER_FITS)}
                    </Text>
                  </View>
                ))}

                {working.length === 0 && (
                  <Text style={[styles.note, { color: t.muted }]}>No rule touched them tonight.</Text>
                )}

                <View style={[styles.afterTotal, { borderTopColor: t.hairline }]}>
                  <Text style={[styles.afterTotalLabel, { color: t.text }]}>Their night</Text>
                  <Text
                    style={[
                      styles.afterTotalValue,
                      { color: theirNight === 0 ? t.muted : moneyColor(t, theirNight) },
                    ]}
                    numberOfLines={1}
                    {...cappedFigure}
                  >
                    {formatSignedToFit(theirNight, AFTER_FITS)}
                  </Text>
                </View>

                {/* Under the total and outside it, in the colour money that is not
                    theirs is drawn in everywhere else on this card. */}
                {holding.map((r) => (
                  <View key={r.key} style={styles.afterRow}>
                    <Text style={[styles.afterLabel, { color: t.muted }]} numberOfLines={2}>
                      {r.label}
                    </Text>
                    {/* Marked with the rows above it — it is outside the total
                        rather than outside the block. */}
                    <Text
                      style={[styles.afterValue, { color: t.muted }]}
                      numberOfLines={1}
                      {...cappedFigure}
                    >
                      {formatSignedToFit(r.amount, AFTER_FITS)}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </>
        )}

        {/* Only while the deductions are still ahead of them. Once the night is
            settled the block above IS what came off, and a line promising it is
            still to happen would be describing a night that has ended. */}
        {!seated && result !== undefined && settlement === null && (
          /* The drawn line names the sample player and so carries her pronoun;
             this is the same sentence with the pronoun that fits everyone. */
          <Text style={[styles.note, { color: t.muted }]}>
            Their result is set. Bills and the piggy bank still come off it at settle-up.
          </Text>
        )}
      </View>
    </Sheet>
  );
}

/*
 * THE SIZE THE SUMMARY ROW IS SET AT, the board's rule point for point
 * (`design/explorations/full-board/screens/40-during-the-game.mjs`, `fitSize`):
 * 26 points while the longest figure fits its share of the card, and below that
 * the size it does fit, to a floor of 18. `room` is the card's inner width per
 * figure on the board's phone — 76 points a third, 116 a half beside the note —
 * and a figure is taken at 0.6 of its size per character. In kit points; the
 * caller scales it with `z()` like every other kit size.
 *
 * At the floor, the widest row the card can hold is three figures of eight
 * characters ("$999,999" beside "−$999,999"); past that, `adjustsFontSizeToFit`
 * takes it down another 30% on a phone, and the row wraps the third figure
 * rather than clip it (B99). No night this app has ever recorded is near it.
 */
const FIT_ROOM = { 3: 76, 2: 116 } as const;
function fitSize(values: readonly string[], across: 2 | 3): number {
  const chars = Math.max(...values.map((v) => v.length));
  return Math.max(18, Math.min(26, Math.floor(FIT_ROOM[across] / (chars * 0.6))));
}

/*
 * WHERE THE WORKING UNDER IT RUNS OUT OF ROOM, which is a different number
 * because it is a different shape of row, and it is NOT part of the owner's
 * 22 November call: that was the summary card's three figures, and no board
 * draws this block.
 *
 * One figure to a line rather than three: 320 points inside the sheet's own
 * margins at 360, a label at 14/400 that may wrap to two lines and give, and a
 * figure at 14/600 — 15/800 on the total — that may not. "−$999,999" is about
 * 81 points at the total's weight and 90 at the reader's text cap, which leaves
 * the label 220 and the two rules that fit least — "Kitchen & drinks · by size
 * of win" and "Back to you · fronted the bill" — take two lines and fit. So a
 * million is where this abbreviates, the same place E6's own row does: the two
 * screens are read one after the other and a figure that changed between them
 * would read as a different figure.
 */
const AFTER_FITS = 1_000_000;

/**
 * A label over a figure, two or three across the summary card.
 *
 * WHERE EACH ONE SITS IS THE ROW'S DECISION, NOT ITS OWN. The row is
 * `space-between`: the gaps are equal, they grow and shrink together, and the
 * composition holds at any figure the night produces. A fixed gap between the
 * first two and `margin-left: auto` on the third — what T4 drew — handed all
 * the slack to one gap, so a night in the millions put the result outside the
 * card at 360 with the reader's text turned up, which is B19.
 *
 * `align` is which of the three this is, and it decides how the label sits over
 * the figure: left at the start, centred in the middle, right at the end — the
 * full board's `stats()`.
 */
function StatPair({
  label,
  value,
  color,
  size,
  align,
}: {
  label: string;
  value: string;
  color: string;
  size: number;
  align: 'start' | 'middle' | 'end';
}) {
  const t = useTheme();
  const textAlign = align === 'middle' ? 'center' : align === 'end' ? 'right' : 'left';
  return (
    <View
      style={[
        styles.stat,
        align === 'middle' && styles.statMiddle,
        align === 'end' && styles.statEnd,
      ]}
    >
      <Text style={[styles.statLabel, { color: t.muted, textAlign }]}>{label.toUpperCase()}</Text>
      <Text
        style={[
          styles.statValue,
          { fontSize: size, lineHeight: size, letterSpacing: -0.02 * size, color, textAlign },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        {...cappedFigure}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * An entry row that is a door, or the same row and nothing else.
 *
 * A settled night's rows lead nowhere — see the footer — and the way NOT to do
 * that is to render a `Pressable` with no handler: it is still a button to a
 * screen reader, still announces itself as one, and still takes a tap that does
 * nothing, which reads as an app that has stopped responding. So the element
 * itself changes, and the row inside it does not.
 */
function PressableOrPlain({
  press,
  style,
  children,
}: {
  press?: () => void;
  style: (state: { pressed: boolean }) => StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  if (press === undefined) return <View style={style({ pressed: false })}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={press} style={style}>
      {children}
    </Pressable>
  );
}

/**
 * "Buy-in", "Rebuy", "Cashed out" — WHAT the line is, and nothing more.
 *
 * Which rebuy it was belongs to the line underneath, where T2 puts it. Saying
 * "Second rebuy" in both places printed the same three words twice, one above
 * the other, and left no room for what the sub-line is actually for: what has
 * happened to this entry since.
 */
function label(kind: 'buyin' | 'rebuy' | 'cashout' | 'expense'): string {
  return kind === 'cashout'
    ? 'Cashed out'
    : kind === 'buyin'
      ? 'Buy-in'
      : kind === 'expense'
        ? /* The bill's own word for one of these, and its section label. */
          'Spend'
        : 'Rebuy';
}

/**
 * One drawn row per thing that happened — N12.
 *
 * The engine folds a correction into the entry it corrects, which is right for
 * the arithmetic and wrong for the list: the screen has to show that the
 * amount changed, when, and from what. So a corrected entry becomes TWO rows —
 * the original at the amount it was written at, struck through, and the
 * correction underneath it — and a voided one stays where it is, struck
 * through, at nothing.
 *
 * Both rows open the same entry, because that is where the correction is made
 * and there is only one entry underneath them.
 *
 * WHAT IS NOT BUILT: the drawn sub-line says "corrected by Marek at 23:10".
 * Nothing records WHO made a correction — the ledger has no author column on
 * the device or the server — so the clause is left off rather than filled with
 * a guess. Flagged, not solved.
 *
 * A twice-corrected entry shows the first amount and the last, not the step
 * between. The chain is in the ledger and the entry screen follows it; the
 * card is a person's night, not an audit trail of one line.
 */
interface EntryRow {
  key: string;
  /** The ledger's own order. The list is a timeline and reads as one. */
  seq: number;
  /**
   * Which entry tapping the row corrects. Always the base entry — and absent
   * on the counted stack, which is not one: there is no ledger row behind it
   * to correct, and E2 is where a count is changed. The row is drawn as plain
   * text rather than as a door that does nothing.
   */
  entryId?: string;
  at: string | undefined;
  title: string;
  sub: string;
  amount: Money;
  struck: boolean;
  /** VOIDED, CORRECTION or QUEUED: one muted mark beside the title (the full board's `mark()`). */
  mark?: 'voided' | 'correction' | 'queued';
}

function entryRows(
  mine: readonly EffectiveEntry[],
  fronted: readonly EffectiveEntry[],
  night: NonNullable<ReturnType<typeof useNight>>,
  queued: ReadonlySet<string>,
  countedStack: Money | undefined,
  closed: string | undefined,
): EntryRow[] {
  const out: EntryRow[] = [];

  /*
   * THE COUNT, LAST — B26.
   *
   * It is the end of their night by definition, so it sorts after every seq
   * the ledger can hold rather than being given one: a count is not an entry
   * and inventing a seq for it would put a non-ledger row into the ledger's
   * own ordering.
   *
   * ⚠ THE PROVENANCE LINE IS NOT DRAWN. H4's cash-out row is "stack counted ·
   * seat closed", which is this movement when a player leaves mid-game; no
   * board draws the same row for the end-of-night count, because no board
   * draws this card after a night has been counted. So it is H4's sentence
   * with the half that is not true here replaced by when it happened, and it
   * is flagged rather than passed off as decided copy. The title is the word
   * the card above, the badge and E2 all already use for this money.
   *
   * A count of $0 is a real, entered count — a busted stack — and gets its row
   * like any other. "Not counted yet" is the undefined case, and draws nothing.
   */
  if (countedStack !== undefined) {
    out.push({
      key: 'final-count',
      seq: Number.MAX_SAFE_INTEGER,
      at: closed,
      title: 'Counted',
      sub: 'stack counted at the close',
      amount: countedStack,
      struck: false,
    });
  }

  /*
   * WHAT THEY BOUGHT FOR THE TABLE, in the same timeline as their chips.
   *
   * The note is the row — "Pizza", "Beers" — exactly as the bill draws it, and
   * an empty note leaves the word alone rather than inventing a description of
   * something nobody described. A voided spend keeps its place struck through,
   * for the reason every other voided row does: the ledger has it.
   */
  for (const e of fronted) {
    const note = night.noteOf[e.id] ?? '';
    out.push({
      key: e.id,
      seq: e.seq,
      entryId: e.id,
      at: night.occurredAt[e.id],
      title: note === '' ? label('expense') : note,
      sub: 'fronted the bill',
      amount: e.voided ? e.originalAmount : e.amount,
      struck: e.voided,
      mark: e.voided ? 'voided' : queued.has(e.id) ? 'queued' : undefined,
    });
  }

  mine.forEach((e, i) => {
    const at = night.occurredAt[e.id];
    const name = label(e.type);
    const gone = e.voided || e.corrected;

    /* The row that replaced it, for both the time it happened and the amount. */
    const correction = e.corrected
      ? [...night.entries]
          .filter((x) => x.correctsEntryId === e.id && x.type === 'correction')
          .sort((a, b) => b.seq - a.seq)[0]
      : undefined;
    const when = correction === undefined ? undefined : night.occurredAt[correction.id];

    out.push({
      key: e.id,
      seq: e.seq,
      entryId: e.id,
      at,
      title: name,
      // The pill says the line no longer counts and the strike shows it, so
      // the sub-line says the one thing neither can: when it was replaced.
      // A plain void keeps its depth — which rebuy this was is still what a
      // reader is looking for.
      sub:
        e.corrected && when !== undefined
          ? `replaced at ${clock(when)}`
          : depth(e, mine, i),
      // The original line keeps the figure it was written at. Showing the
      // corrected amount here would put the same money on the screen twice.
      amount: gone ? e.originalAmount : e.amount,
      struck: gone,
      // The board marks BOTH the voided line and the superseded one VOIDED —
      // in an append-only ledger a correction is a reversal plus a new row,
      // and the reader is being told the same thing either way: this line no
      // longer counts. The sub-line says which of the two it was.
      mark: gone ? 'voided' : queued.has(e.id) ? 'queued' : undefined,
    });

    if (!e.corrected) return;

    out.push({
      key: `${e.id}:correction`,
      // A correction happened when it happened. Pinning it under the line it
      // replaces would put 11:54 between 09:45 and 10:36, and the time column
      // is the one thing on this screen a reader trusts to be in order. The
      // two rows name each other instead.
      seq: correction?.seq ?? e.seq,
      entryId: e.id,
      at: when,
      // The money is still a rebuy; what is new is that it replaces one. The
      // pill carries that, so the title stays what the line IS.
      title: name,
      sub: `replaces the ${clock(at)} ${name.toLowerCase()}`,
      amount: e.amount,
      struck: false,
      mark: 'correction',
    });
  });

  return out.sort((a, b) => a.seq - b.seq);
}

/** How deep this entry is: first buy-in, second rebuy, chips counted. */
function depth(
  e: { type: string },
  all: readonly { type: string }[],
  index: number,
): string {
  return e.type === 'cashout'
    ? 'stack counted · seat closed'
    : e.type === 'buyin'
      ? 'first buy-in'
      : `${ordinal(all.slice(0, index + 1).filter((x) => x.type === 'rebuy').length)} rebuy`;
}

const ordinal = (n: number): string =>
  n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : `${n}th`;

/**
 * When the night stopped being played — E6's own answer, reused.
 *
 * `endedAt` is the field, and a night that never passed through it falls back
 * to the last entry's stamp: the last chip to move is when the table stopped.
 * `settled.tsx` § metaLine says the same thing at more length; the point of
 * repeating the rule and not the reasoning is that the row on E6 and the card
 * it opens have to agree.
 */
function closedAt(night: NonNullable<ReturnType<typeof useNight>>): string | undefined {
  if (night.endedAt !== undefined) return night.endedAt;
  const stamps = Object.values(night.occurredAt);
  return stamps.length === 0 ? undefined : stamps.reduce((a, b) => (a > b ? a : b));
}

const clock = (iso: string | undefined): string =>
  iso === undefined
    ? ''
    : new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const styles = StyleSheet.create({
  /* The sheet's body: the kit's `.mbody`, 20 in and 12 between groups. */
  body: { paddingHorizontal: z(20), paddingTop: z(2), gap: z(12) },

  /*
   * THE GAPS ARE WHATEVER IS LEFT, SHARED EQUALLY — see the note above StatPair.
   * `gap` under `space-between` is a floor, not a spacing: the row hands out its
   * slack evenly and only falls back to this when there is none.
   *
   * B99: the pairs wrap. A third that will not fit drops to a second line
   * rather than clipping or leaving the card. At the board's figures nothing
   * wraps, because the size above was chosen so it would not.
   */
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: z(8),
    rowGap: z(10),
  },
  stat: { minWidth: 0, flexShrink: 1 },
  statMiddle: { alignItems: 'center' },
  statEnd: { alignItems: 'flex-end' },
  statLabel: { fontSize: z(10.5), lineHeight: z(10.5), fontWeight: '700', letterSpacing: z(1.05) },
  statValue: { fontFamily: 'head', fontWeight: '700', marginTop: z(6), fontVariant: ['tabular-nums'] },
  summaryNote: { fontSize: z(12), lineHeight: z(16.2), maxWidth: z(104), textAlign: 'right' },

  /* The kit's `row()` with a leading time: 44 high, 8 above and below. */
  row: { flexDirection: 'row', alignItems: 'center', gap: z(10), minHeight: z(44), paddingVertical: z(8) },
  // B99: grows with the reader's text rather than clipping the minutes.
  time: { minWidth: z(40), flexShrink: 0, fontSize: z(12.5), fontWeight: '600', fontVariant: ['tabular-nums'] },
  entryText: { flex: 1, minWidth: 0 },
  /* WRAPS, so a mark beside the title drops under it rather than squeezing
     the title to `Reb…` — B137, at 120% text `Rebuy` had 45 of its 66. */
  entryHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: z(7) },
  struck: { textDecorationLine: 'line-through' },
  entryType: { fontSize: z(15.5), fontWeight: '600', lineHeight: z(18.6), flexShrink: 1 },
  mark: { paddingVertical: z(3), paddingHorizontal: z(7), borderRadius: 999 },
  markText: { fontSize: z(9.5), lineHeight: z(9.5), fontWeight: '700', letterSpacing: z(0.95) },
  provenance: { fontSize: z(12), lineHeight: z(15), marginTop: z(2) },
  entryAmount: {
    fontFamily: 'head',
    fontSize: z(16.5),
    fontWeight: '700',
    lineHeight: z(18.2),
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
    flexShrink: 0,
  },

  /*
   * THE WORKING: a row per rule, the total under a hairline, the float under
   * that — E6's deductions block, set in a card like every other group here.
   */
  after: { gap: z(6) },
  afterRow: { flexDirection: 'row', alignItems: 'baseline', gap: z(10) },
  afterLabel: { fontSize: z(14), fontWeight: '400', lineHeight: z(19), flexShrink: 1 },
  /* NEVER SHRINKS — B18. The label beside it is words and gives instead. */
  afterValue: {
    marginLeft: 'auto',
    flexShrink: 0,
    fontFamily: 'head',
    fontSize: z(14.5),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  afterTotal: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: z(8),
    marginTop: z(2),
    paddingTop: z(8),
    borderTopWidth: 1,
  },
  afterTotalLabel: { fontSize: z(11), fontWeight: '700', letterSpacing: z(1.32), textTransform: 'uppercase' },
  afterTotalValue: {
    marginLeft: 'auto',
    flexShrink: 0,
    fontFamily: 'head',
    fontSize: z(16.5),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  /* The kit's `note()`. */
  note: { fontSize: z(13), lineHeight: z(18.85), marginHorizontal: z(2) },
  pair: { flexDirection: 'row', gap: z(8) },
  half: { flex: 1 },
});
