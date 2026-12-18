/**
 * Settle the two real nights through packages/core and write figures.json:
 * every figure the board prints, read off the engine, none typed by hand.
 *
 *   npx vite-node design/explorations/game-end-audit/nights.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  money, settle, balanceCheck, gameResults, resultFormula, ruleOutcomes,
  type LedgerEntry, type MoneyRule, type Player, type Money,
} from '../../../packages/core/src/index';

const here = dirname(fileURLToPath(import.meta.url));
const src = JSON.parse(readFileSync(join(here, 'nights.json'), 'utf8'));

const out: any[] = [];
for (const n of src.nights) {
  const names = new Set<string>();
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
  const result = settle({ players, entries, finalCounts, rules, roundingMode: n.roundingMode });
  let bc: unknown = null; try { bc = (balanceCheck as any)({ entries, finalCounts }); } catch (e) { bc = String(e); }
  const safe = (f: () => unknown) => { try { return f(); } catch (e) { return `ERR ${(e as Error).message}`; } };
  const rec = {
    key: n.key, label: n.label, currency: n.currency, stakes: n.stakes, started: n.started, ended: n.ended,
    roundingMode: n.roundingMode,
    entries: entries.length,
    buyins: entries.filter((e) => e.type === 'buyin' || e.type === 'rebuy').length,
    reconciliation: result.reconciliation,
    totalOffTable: result.totalOffTable,
    rounding: { on: result.rounding.on, worst: (result.rounding as any).worst },
    players: result.players.map((p: any) => ({
      name: p.playerId, boughtIn: p.boughtIn, cashedOut: p.cashedOut, gross: p.grossResult,
      deducted: p.deducted, credited: p.credited, final: p.finalPosition,
    })),
    deductions: result.deductions.map((d: any) => ({ rule: d.ruleId, total: d.total, charges: d.charges, credits: d.credits })),
    transfers: result.transfers.map((t) => [t.fromPlayerId, t.toPlayerId, t.amount]),
    stored: n.stored,
    matchesStored: JSON.stringify(result.transfers.map((t) => [t.fromPlayerId, t.toPlayerId, t.amount])) === JSON.stringify(n.stored.transfers)
      && result.totalOffTable === n.stored.totalOffTable,
    gameResults: safe(() => (gameResults as any)(result, players)),
    formula: safe(() => result.players.map((p) => [p.playerId, (resultFormula as any)(result, p.playerId, players)])),
    outcomes: safe(() => (ruleOutcomes as any)(result, rules, players)),
  };
  out.push(rec);
}
writeFileSync(join(here, 'figures.json'), JSON.stringify(out, null, 1));
for (const r of out) {
  console.log(r.label, 'entries', r.entries, 'off', r.totalOffTable, 'matches stored:', r.matchesStored, 'recon', JSON.stringify(r.reconciliation).slice(0, 200));
  for (const p of r.players) console.log('  ', p.name.padEnd(8), p.boughtIn, p.cashedOut, p.gross, p.deducted, p.credited, '=>', p.final);
  console.log('  transfers', JSON.stringify(r.transfers));
}
