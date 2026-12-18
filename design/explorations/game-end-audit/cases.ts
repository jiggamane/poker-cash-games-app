/**
 * THE EDGE CASES OF THE V3 FLOW, run through packages/core. Each one starts
 * from the real 12 December night and changes one thing, then reads the rows
 * the prototype draws (`settledRows(result,'final')`, the settled night's own
 * call) and says what lands where. Writes cases.json, which build.mjs draws.
 *
 *   npx vite-node design/explorations/game-end-audit/cases.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  money, settle, settledRows,
  type LedgerEntry, type MoneyRule, type Player, type Money,
} from '../../../packages/core/src/index';

const here = dirname(fileURLToPath(import.meta.url));
const src = JSON.parse(readFileSync(join(here, 'nights.json'), 'utf8'));
const base = src.nights.find((n: any) => n.key === 'dec12');
const clone = () => JSON.parse(JSON.stringify(base));

function run(n: any, extraPlayers: string[] = [], manual?: (rules: MoneyRule[]) => void) {
  const names = new Set<string>(extraPlayers);
  for (const [, who, , x] of n.entries) { if (who) names.add(who); if (x?.payer) names.add(x.payer); }
  for (const k of Object.keys(n.counts)) names.add(k);
  for (const r of n.rules) names.add(r.collector);
  const players: Player[] = [...names].map((name) => ({ id: name, name, atTable: name in n.counts }));
  const entries: LedgerEntry[] = n.entries.map(([type, who, amount, x]: any, i: number) => ({
    id: `e${i + 1}`, seq: i + 1, type,
    playerId: type === 'expense' || type === 'void' ? null : who,
    payerId: x?.payer ?? null, coveredBy: x?.coveredBy ?? null,
    correctsEntryId: x?.corrects ? `e${x.corrects}` : null,
    amount: money(amount),
  }));
  const finalCounts = new Map<string, Money>(Object.entries(n.counts).map(([k, v]) => [k, money(v as number)]));
  const rules: MoneyRule[] = n.rules.map(({ collector, ...r }: any) => ({ ...r, amount: money(r.amount), collectorPlayerId: collector }));
  manual?.(rules);
  try {
    const result = settle({ players, entries, finalCounts, rules, roundingMode: n.roundingMode, ...(n.ack ? { acknowledgedDiscrepancy: { ...n.ack, amount: money(n.ack.amount) } } : {}) } as any);
    const rows = settledRows(result, 'final').map((r) => ({
      name: r.player.playerId,
      net: r.net,
      terms: r.terms.filter((t) => t.kind !== 'in' && t.kind !== 'out').map((t) => `${t.kind}${t.destination ? ':' + t.destination : ''} ${t.amount}`),
    }));
    const onRows = new Set(rows.map((r) => r.name));
    const spendTotal = n.entries.filter((e: any) => e[0] === 'expense').reduce((s: number, e: any) => s + e[2], 0);
    const billShared = result.deductions.filter((d) => d.destination === 'bill').reduce((s, d) => s + d.total, 0);
    return {
      ok: true,
      anything: result.deductions.some((d) => d.total > 0),
      rows,
      offRows: result.players.filter((p) => !onRows.has(p.playerId) && (p.finalPosition !== 0)).map((p) => `${p.playerId} ${p.finalPosition}`),
      difference: result.reconciliation.difference,
      spendTotal, billShared,
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

const cases: { id: string; what: string; out: any }[] = [];
const add = (id: string, what: string, n: any, extra?: string[], manual?: (r: MoneyRule[]) => void) =>
  cases.push({ id, what, out: run(n, extra, manual) });

add('base', '12 Dec as played', clone());

{ const n = clone(); n.entries = n.entries.map((e: any) => e[0] === 'expense' ? ['expense', null, 1400, { payer: 'Shono', note: 'Food' }] : e);
  add('fronter-lost', 'The bill fronted by a loser (Shono, −9,200), so winners-only never charges him', n); }

{ const n = clone(); n.entries = n.entries.map((e: any) => e[0] === 'expense' ? ['expense', null, 1400, { payer: 'Nino', note: 'Food' }] : e);
  add('fronter-away', 'The bill fronted by someone who never sat down (Nino)', n, ['Nino']); }

{ const n = clone(); n.rules[1].collector = 'Nino';
  add('piggy-away', 'The piggy bank held by someone not at the table', n, ['Nino']); }

{ const n = clone(); n.entries = n.entries.map((e: any) => e[0] === 'expense' ? ['expense', null, 1400, { coveredBy: 'kitty', note: 'Food' }] : e);
  add('covered-kitty', 'The bill paid out of the piggy bank', n); }

{ const n = clone(); n.entries = n.entries.map((e: any) => e[0] === 'expense' ? ['expense', null, 1400, { coveredBy: 'unpaid', note: 'Food' }] : e);
  add('covered-unpaid', 'The bill not paid yet by anyone', n); }

{ const n = clone(); n.entries = n.entries.flatMap((e: any) => e[0] === 'expense'
    ? [['expense', null, 900, { payer: 'Vahicka', note: 'Food' }], ['expense', null, 500, { payer: 'Rati', note: 'Drinks' }]] : [e]);
  add('two-fronters', 'Two spends, two fronters (a winner and a loser)', n); }

{ const n = clone(); n.rules = n.rules.filter((r: any) => r.destination !== 'bill');
  add('spend-no-bill-rule', 'A spend on the night and no rule that shares a bill (15 Dec as played)', n); }

{ const n = clone(); n.entries = n.entries.filter((e: any) => e[0] !== 'expense');
  add('bill-rule-no-spend', 'A bill rule on and nothing spent', n); }

{ const n = clone(); n.entries = n.entries.filter((e: any) => e[0] !== 'expense'); n.rules[1].active = false;
  add('nothing', 'No spend, piggy bank switched off', n); }

{ const n = clone(); n.rules[0].charge = 'everyone_flat'; n.rules[0].split = 'evenly';
  add('bill-everyone', 'The bill split evenly over everyone, losers included', n); }

{ const n = clone(); n.rules[1].destination = 'host_fee';
  add('host-fee', 'The 10% goes to the host as a fee (no glyph: the row says "host")', n); }

{ const n = clone(); n.rules[1].destination = 'next_pot';
  add('next-pot', 'The 10% is carried to the next pot (no glyph: "next pot")', n); }

{ const n = clone(); n.roundingMode = 'hundreds';
  add('rounding', 'Rounded to hundreds', n); }

{ const n = clone(); for (const k of Object.keys(n.counts)) n.counts[k] = 0;
  /* nobody won: everyone cashes out what they bought in */
  const inOf: Record<string, number> = {};
  for (const [t, who, amt] of n.entries) if (t === 'buyin' || t === 'rebuy') inOf[who] = (inOf[who] ?? 0) + amt;
  for (const k of Object.keys(n.counts)) n.counts[k] = inOf[k] ?? 0;
  add('no-winners', 'Everyone ends level, a bill to share among winners only', n); }

{ const n = clone(); n.counts.Oto -= 20;
  add('unbalanced', 'Count short by 20 and not written off', n); }

{ const n = clone(); n.counts.Oto -= 20; n.ack = { amount: -20, confirmedByUserId: 'host', confirmedAt: '2026-12-12T23:00:00Z', note: 'w/o' };
  add('written-off', 'Count short by 20, written off on E5, then on to Deductions', n); }

{ const n = clone(); add('manual-share', 'A share typed by hand (Levani pays 600 of the bill)', n, [], (rules) => {
  (rules[0] as any).manualCharges = [{ playerId: 'Levani', amount: money(600) }]; }); }


/* "COLLECTED BY", every state the rule editor allows (owner, board comment 18 Dec). */
{ const n = clone(); n.rules[1].collector = 'Vahicka';
  add('collector-seated', 'Collected by: a player at the table', n); }
{ const n = clone(); add('collector-unset', 'Collected by: left unset — the editor says "held by the group"', n, [], (rules) => { rules[1].collectorPlayerId = '' as any; }); }
{ const n = clone(); add('collector-bill-unset', 'A bill rule made in the app: the editor hides Collected by, so it is unset', n, [], (rules) => { rules[0].collectorPlayerId = '' as any; }); }
{ const n = clone(); add('collector-late', 'Collected by: someone not playing, on a rule added after the night opened', n, [], (rules) => { rules[1].collectorPlayerId = 'Nino' as any; }); }

writeFileSync(join(here, 'cases.json'), JSON.stringify(cases, null, 1));
for (const c of cases) {
  console.log(`\n## ${c.id} — ${c.what}`);
  if (!c.out.ok) { console.log('  REFUSED:', c.out.error); continue; }
  console.log(`  anything=${c.out.anything} spends=${c.out.spendTotal} billShared=${c.out.billShared} diff=${c.out.difference} offRows=${JSON.stringify(c.out.offRows)}`);
  for (const r of c.out.rows) console.log('  ', r.name.padEnd(8), String(r.net).padStart(7), r.terms.join(' | '));
}
