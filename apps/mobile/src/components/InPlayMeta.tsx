import type { Money } from '@poker-club/core';
import { Text } from './Text';
import { StyleSheet, View } from 'react-native';
import { T } from '../design/scale';
import { useTheme } from '../design/useTheme';
import { formatToFit } from '../lib/money';

/**
 * THE TOTAL IN PLAY ON A SCREEN'S META LINE — `08:56 → 12:12 · $5,000 in play`.
 *
 * Owner, 21 December: H1 of the header round, picked over the 20 December
 * `IN PLAY` label that headed the list ("I didn't like the way it looked"), and
 * then "do the same on watch and deductions". So it is one component and the
 * three screens cannot drift: `/settled` and `/watch` lead with their own meta
 * words, Deductions has none and the line is the total alone.
 *
 * Goes in `Screen`'s `metaNode`. The figure is the caller's, and every caller
 * reads it off `balanceCheck().boughtIn` — the figure Count up's `Balanced
 * $39,000 in play` and the CHIPS block read.
 */
export function InPlayMeta({ lead, amount }: { lead?: string; amount: Money }) {
  const t = useTheme();
  const total = (
    <Text style={[styles.total, { color: t.onTopMuted }]} numberOfLines={1}>
      {lead === undefined ? '' : '\u00A0· '}
      <Text style={[styles.figure, { color: t.onTop }]}>{formatToFit(amount, FITS)}</Text>
      {' in play'}
    </Text>
  );
  if (lead === undefined) return total;
  /* TWO TEXTS IN A ROW, SO IT IS THE LEAD THAT GIVES. As one string the line
     cut its own end, and the end is the money: `/watch` read `settled ·
     $5,000 in p…` at 393 points on the first build. */
  return (
    <View style={styles.row}>
      <Text style={[styles.lead, { color: t.onTopMuted }]} numberOfLines={1}>
        {lead}
      </Text>
      {total}
    </View>
  );
}

/* Everything under seven figures in full; past that a compact figure rather
   than a clipped one — the rows' own threshold. */
const FITS = 1_000_000;

const styles = StyleSheet.create({
  /* The meta line's own type (`Screen`'s `T.lookMeta`), and the figure a weight
     up in the head face, as every total on these screens is drawn. */
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, minWidth: 0 },
  lead: { ...T.lookMeta, flexShrink: 1 },
  total: { ...T.lookMeta, flexShrink: 0 },
  figure: { fontFamily: 'head', fontWeight: '700' },
});
