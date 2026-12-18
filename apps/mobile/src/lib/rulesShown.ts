import type { Deduction, Money, MoneyRule } from '@poker-club/core';

/**
 * Every rule Deductions draws: what the engine applied, then each rule that is
 * switched on and took nothing — B149.
 *
 * The engine leaves a rule out of `deductions` when it took $0 from anybody
 * (`settlement.ts`), which is right for the arithmetic and wrong for the one
 * screen where tonight's rules are reviewed: a rule added late, or one nobody
 * qualified for, simply was not there, and nothing said it was on. A rule that
 * is switched off is still not drawn — that is a decision, not an outcome.
 *
 * The added ones carry no charges, so the screen draws them as a head alone
 * (owner, 18 December): the name, Change, and an em dash.
 */
export function rulesShown(
  rules: readonly MoneyRule[],
  deductions: readonly Deduction[],
): Deduction[] {
  const applied = new Set(deductions.map((d) => d.ruleId));
  return [
    ...deductions,
    ...[...rules]
      .filter((r) => r.active && !applied.has(r.id))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => ({
        ruleId: r.id,
        name: r.name,
        destination: r.destination,
        total: 0 as Money,
        charges: [],
        credits: [],
      })),
  ];
}
