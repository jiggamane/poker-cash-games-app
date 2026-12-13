import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { money, potLimit, POT_LIMIT_RULES, type PotLimitSize } from '@poker-club/core';
import { Card, SectionLabel } from '../src/components/Card';
import { Icon } from '../src/components/Icon';
import { Keypad } from '../src/components/Keypad';
import { Screen } from '../src/components/Screen';
import { Text } from '../src/components/Text';
import { amountOf, useTypedAmount } from '../src/components/typedAmount';
import { cappedFigure } from '../src/design/tokens';
import { z } from '../src/design/scale';
import { useTheme } from '../src/design/useTheme';
import { formatMoney } from '../src/lib/money';

/**
 * Pot limit — the most you can bet or raise, and the rule that makes it so.
 * Poker tools' fourth tile, 13 December, the owner's request.
 *
 * A PUSH (Chrome A, back → Poker tools): a tool you stay in for the whole
 * hand, like the calculator. Nothing here reads or writes the night.
 *
 * THE ANSWER IS THE TOP OF THE SCREEN AND NEVER MOVES. The question at the
 * table is one number — "what's pot?" — asked with chips in one hand, so the
 * figure leads, in the words it is announced in (*Raise to*), and the four
 * amounts it is made of sit directly under it, each one thing a player can
 * see on the felt:
 *
 *   Pot before this round    what the dealer has gathered
 *   Bet to you               the biggest bet out there
 *   Other bets this round    everything else in front of other players
 *   You already have in      your own blind or earlier bet
 *
 * The first two answer most hands and are where *Done* walks; the other two
 * are 0 until somebody needs them. The keypad is up on the first field when
 * the screen opens, so the first touch is a digit.
 *
 * WHY, NOT JUST WHAT. Under the amounts the sum is written the way the rule
 * is said aloud — call, count the pot with the call in it, raise by that —
 * with the figures of this hand in it, and under the sum the sentences of the
 * rule THIS hand leans on and no others (`PotLimit.notes`). A raise that has
 * just been called too big is an argument, and what settles it is the line
 * of the rule, next to the arithmetic.
 *
 * ALL THE ARITHMETIC IS `potLimit()` IN `packages/core`, and so are the rule's
 * sentences. This file lays out what that returns and adds up nothing.
 *
 * ⚠ COPY NOT DRAWN by any handoff, and no board drew this screen: every
 * string is UNSURE (`docs/screens.md` § Pot limit). The tile borrows the
 * `session` drawing — a chip stack — because no drawing was made for it.
 */
type Field = 'middle' | 'facing' | 'others' | 'mine';

const FIELDS: readonly { id: Field; label: string; hint: string }[] = [
  { id: 'middle', label: 'Pot before this round', hint: 'earlier rounds and antes' },
  { id: 'facing', label: 'Bet to you', hint: 'the biggest bet this round' },
  { id: 'others', label: 'Other bets this round', hint: 'calls, smaller bets, a blind' },
  { id: 'mine', label: 'You already have in', hint: 'your blind or earlier bet' },
];

const SHORT_PHONE = 700;

const fm = (n: number) => formatMoney(money(n));

export default function PotLimitScreen() {
  const t = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTo = from === 'tonight' ? 'Tonight' : 'Poker tools';

  const middle = useTypedAmount(0);
  const facing = useTypedAmount(0);
  const others = useTypedAmount(0);
  const mine = useTypedAmount(0);
  const fields = { middle, facing, others, mine };
  const [editing, setEditing] = useState<Field | null>('middle');

  const v = {
    middle: amountOf(middle.typed),
    facing: amountOf(facing.typed),
    others: amountOf(others.typed),
    mine: amountOf(mine.typed),
  };
  const p = potLimit(v);
  const ok = p.problem === null;
  const raise = p.kind === 'raise';

  /* *Done* walks the two amounts most hands need — the pot, then the bet —
     while the next is blank, and otherwise puts the keypad away. */
  const done = () => setEditing(editing === 'middle' && v.facing === 0 ? 'facing' : null);

  const clear = () => {
    for (const f of Object.values(fields)) f.offer(0);
    setEditing('middle');
  };

  /* The amount being typed stays above the keypad — the calculator's rule of
     4 November, and its mechanism. */
  const { height: screenH } = useWindowDimensions();
  const scroller = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const scrolledY = useRef(0);
  const typingRef = useRef<ComponentRef<typeof View> | null>(null);
  useEffect(() => {
    if (editing === null) return;
    const id = setTimeout(() => {
      const box = typingRef.current;
      const view = scroller.current as unknown as ComponentRef<typeof View> | null;
      if (box === null || view === null) return;
      view.measureInWindow((_x, top, _w, height) => {
        box.measureInWindow((_fx, y, _fw, h) => {
          const air = 12;
          let by = 0;
          if (y + h > top + height - air) by = y + h - (top + height - air);
          else if (y < top + air) by = y - (top + air);
          if (by !== 0) scroller.current?.scrollTo({ y: Math.max(0, scrolledY.current + by), animated: true });
        });
      });
    }, 60);
    return () => clearTimeout(id);
  }, [editing]);

  const restart = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New hand"
      hitSlop={8}
      onPress={clear}
      style={({ pressed }) => [styles.restart, { backgroundColor: t.onTopFill, opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name="restart" color={t.onTop} size={z(18)} />
    </Pressable>
  );

  const answer = ok ? fm(p.max.to) : '—';
  /* The figure steps down as it lengthens rather than cut (`typedFigureSize`'s
     reasoning): five nine-digit amounts is fourteen characters. */
  const answerSize = answer.length <= 8 ? 38 : answer.length <= 10 ? 32 : 25;

  /* The pot with the call in it, term by term, in the order of the fields. */
  const terms = [v.middle, v.facing, v.others, v.mine, p.call].filter((n) => n > 0).map(fm);

  return (
    <Screen
      title="Pot limit"
      backTo={backTo}
      meta="the most you can bet or raise"
      metaTrailing={restart}
      metaTrailingInline
      footer={editing === null ? undefined : <Keypad {...fields[editing].keys} compact={screenH < SHORT_PHONE} />}
      footerPad={editing === null}
      bar={editing === null ? undefined : [{ label: 'Done', onPress: done }]}
      scrollRef={scroller}
      onScrollY={(y) => (scrolledY.current = y)}
    >
      <View style={styles.body}>
        {/* THE ANSWER. */}
        <Card pad>
          <View nativeID="pot-limit-answer" accessible accessibilityLabel={ok ? `${raise ? 'Raise to' : 'Bet up to'} ${answer}` : (p.problem ?? '')}>
            <Text style={[styles.answerLabel, { color: t.muted }]}>{raise ? 'Raise to' : 'Bet up to'}</Text>
            <Text
              {...cappedFigure}
              nativeID="pot-limit-max"
              style={[styles.answer, { color: ok ? t.text : t.muted, fontSize: z(answerSize), lineHeight: z(answerSize + 4) }]}
            >
              {answer}
            </Text>
            <Text nativeID="pot-limit-line" style={[styles.answerLine, { color: t.muted }]}>
              {!ok
                ? p.problem
                : !raise
                  ? 'the whole pot'
                  : p.call === 0
                    ? `nothing to call, raise ${fm(p.max.by)}`
                    : `call ${fm(p.call)}, raise ${fm(p.max.by)} more`}
              {ok && v.mine > 0 && ` · ${fm(p.max.more)} from you now`}
            </Text>
          </View>
          {ok && (
            <View style={[styles.parts, { borderTopColor: t.hairline }]}>
              <Part label="½ pot" size={p.half} />
              <Part label="⅔ pot" size={p.twoThirds} />
              <Part label="¾ pot" size={p.threeQuarters} />
            </View>
          )}
        </Card>

        {/* THE FOUR AMOUNTS. */}
        <Card pad style={styles.fields}>
          {FIELDS.map((f, i) => {
            const active = editing === f.id;
            const shown = fm(v[f.id]);
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityLabel={`${f.label}, ${shown}`}
                onPress={() => {
                  /* A field is opened to be typed over, not appended to. */
                  fields[f.id].offer(v[f.id]);
                  setEditing(f.id);
                }}
                style={[styles.field, i < FIELDS.length - 1 && { borderBottomColor: t.hairline, borderBottomWidth: 1 }]}
              >
                <View style={styles.fieldWords}>
                  <Text style={[styles.fieldLabel, { color: t.text }]}>{f.label}</Text>
                  <Text style={[styles.fieldHint, { color: t.muted }]}>{f.hint}</Text>
                </View>
                <View
                  ref={active ? typingRef : undefined}
                  nativeID={`pot-limit-${f.id}`}
                  style={[styles.amountBox, { borderColor: active ? t.text : 'transparent' }]}
                >
                  <Text {...cappedFigure} style={[styles.amount, { color: t.text }]}>
                    {shown}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </Card>

        {/* WHY: the sum as the rule says it, then the rule. */}
        {ok && (
          <View style={styles.why}>
            <SectionLabel text="How it adds up" quiet />
            <Card pad>
              <View nativeID="pot-limit-steps">
                {raise ? (
                  <>
                    <Step
                      n="1"
                      label={p.call === 0 ? 'Nothing to call' : 'You call'}
                      sub={v.mine > 0 && p.call > 0 ? `${fm(v.facing)} − ${fm(v.mine)} already in` : undefined}
                      figure={fm(p.call)}
                    />
                    <Step
                      n="2"
                      label={p.call === 0 ? 'The pot' : 'The pot with your call'}
                      sub={terms.length > 1 ? terms.join(' + ') : undefined}
                      figure={fm(p.potWithCall)}
                    />
                    <Step n="3" label="Raise by up to that" figure={`+${fm(p.max.by)}`} />
                    <Step
                      label="Raise to"
                      sub={`${fm(v.facing)} + ${fm(p.max.by)}`}
                      figure={fm(p.max.to)}
                      total
                    />
                  </>
                ) : (
                  <>
                    <Step n="1" label="The pot" figure={fm(p.potNow)} />
                    <Step label="Bet up to" figure={fm(p.max.to)} total />
                  </>
                )}
              </View>
              <View nativeID="pot-limit-rules" style={[styles.rules, { borderTopColor: t.hairline }]}>
                {p.notes.map((note) => (
                  <Text key={note} style={[styles.rule, { color: t.muted }]}>
                    {POT_LIMIT_RULES[note]}
                  </Text>
                ))}
              </View>
            </Card>
          </View>
        )}
      </View>
    </Screen>
  );
}

/** A part-pot size: what the bet would be TO, the same figure the headline gives. */
function Part({ label, size }: { label: string; size: PotLimitSize }) {
  const t = useTheme();
  return (
    <View style={styles.part} accessible accessibilityLabel={`${label}, ${fm(size.to)}`}>
      <Text style={[styles.partLabel, { color: t.muted }]}>{label}</Text>
      <Text {...cappedFigure} numberOfLines={1} adjustsFontSizeToFit style={[styles.partFigure, { color: t.text }]}>
        {fm(size.to)}
      </Text>
    </View>
  );
}

function Step({
  n,
  label,
  sub,
  figure,
  total = false,
}: {
  n?: string;
  label: string;
  sub?: string | undefined;
  figure: string;
  total?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={[styles.step, total && [styles.total, { borderTopColor: t.hairline }]]}>
      <Text style={[styles.stepN, { color: t.muted }]}>{n ?? '='}</Text>
      <View style={styles.stepWords}>
        <Text style={[styles.stepLabel, total && styles.stepTotal, { color: t.text }]}>{label}</Text>
        {sub !== undefined && <Text style={[styles.stepSub, { color: t.muted }]}>{sub}</Text>}
      </View>
      <Text {...cappedFigure} style={[styles.stepFigure, total && styles.stepTotal, { color: t.text }]}>
        {figure}
      </Text>
    </View>
  );
}

/*
 * No board drew this. The measures are the calculator's pot odds card's
 * (`PotOddsCard`, the full board's `odds-amount`), so the two tools read as
 * one hand: the label 700 15 against a 700 17 figure in a 2-point outline
 * while it is typed, hints and formulas at 11.5–12.5 muted, the headline in
 * the title face.
 */
const styles = StyleSheet.create({
  body: { paddingHorizontal: z(18), paddingTop: z(12), gap: z(12) },
  restart: { width: z(34), height: z(34), borderRadius: z(17), alignItems: 'center', justifyContent: 'center' },

  answerLabel: { fontSize: z(13), fontWeight: '600' },
  answer: { fontFamily: 'head', fontWeight: '800', letterSpacing: z(-1), fontVariant: ['tabular-nums'], marginTop: z(2) },
  answerLine: { fontSize: z(13), lineHeight: z(18), marginTop: z(2), fontVariant: ['tabular-nums'] },
  parts: { flexDirection: 'row', gap: z(8), marginTop: z(10), paddingTop: z(10), borderTopWidth: 1 },
  part: { flex: 1, minWidth: 0 },
  partLabel: { fontSize: z(11.5) },
  partFigure: { fontFamily: 'head', fontSize: z(15), lineHeight: z(19), fontWeight: '700', fontVariant: ['tabular-nums'] },

  fields: { paddingVertical: z(2) },
  field: { flexDirection: 'row', alignItems: 'center', gap: z(10), minHeight: z(52), paddingVertical: z(7) },
  fieldWords: { flex: 1, minWidth: 0 },
  fieldLabel: { fontSize: z(15), fontWeight: '700' },
  fieldHint: { fontSize: z(11.5), lineHeight: z(15), marginTop: z(1) },
  amountBox: { borderWidth: 2, borderRadius: z(9), paddingVertical: z(3), paddingHorizontal: z(7), minWidth: z(56), alignItems: 'flex-end' },
  amount: { fontFamily: 'head', fontSize: z(17), lineHeight: z(20), fontWeight: '700', fontVariant: ['tabular-nums'] },

  why: { gap: z(12) },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: z(8), paddingVertical: z(5) },
  stepN: { width: z(12), fontSize: z(12.5), lineHeight: z(19), fontWeight: '700', fontVariant: ['tabular-nums'] },
  stepWords: { flex: 1, minWidth: 0 },
  stepLabel: { fontSize: z(13.5), lineHeight: z(19), fontWeight: '500' },
  stepSub: { fontSize: z(11.5), lineHeight: z(15.5), fontVariant: ['tabular-nums'] },
  stepFigure: { fontFamily: 'head', fontSize: z(14.5), lineHeight: z(19), fontWeight: '700', fontVariant: ['tabular-nums'] },
  total: { borderTopWidth: 1, marginTop: z(4), paddingTop: z(8) },
  stepTotal: { fontWeight: '800' },
  rules: { marginTop: z(8), paddingTop: z(8), borderTopWidth: 1, gap: z(6) },
  rule: { fontSize: z(11.5), lineHeight: z(16.5) },
});
