"""THROWAWAY: the night's total in play on the game-end screens, two ways, to be
photographed and undone with `git checkout apps/mobile`. Never committed as app
code. Every piece is one the app already draws:

  A  a TermBar row in the bottom card, beside Rounding and Ended —
     `In play · $39,000` | `44 buy-ins` (Count up's word, the chips block's count)
  B  a SectionLabel above the list, as THE BILL and the v3 rule labels —
     `IN PLAY · 44 BUY-INS` ........ `$39,000`

The figure is `balanceCheck().boughtIn` and the count `.entries` — the same call
the On table view's CHIPS block and Count up's header read.

    TOTAL=A python3 design/explorations/game-end-audit/total-proto.py
"""
import os, pathlib

root = pathlib.Path(__file__).resolve().parents[3] / 'apps/mobile'
OPT = os.environ.get('TOTAL', 'A')

# ── /settled ────────────────────────────────────────────────────────────────
p = root / 'app/settled.tsx'
s = p.read_text()
s = s.replace("import { Card } from '../src/components/Card';",
              "import { Card, SectionLabel } from '../src/components/Card';\nimport { formatToFit } from '../src/lib/money';", 1)
if OPT == 'A':
    s = s.replace("      <Card>\n      {showsStep && <RoundingBar mode={night.roundingMode} bare />}",
                  "      <Card>\n      {balance !== null && (\n        <TermBar label={`In play · ${formatToFit(balance.boughtIn, ROW_FITS)}`} value={`${balance.entries} buy-ins`} bare />\n      )}\n      {showsStep && <RoundingBar mode={night.roundingMode} bare />}", 1)
else:
    s = s.replace("        <Card>\n          {rows.map((row, i) => (",
                  "        {balance !== null && (\n          <SectionLabel text={`In play · ${balance.entries} buy-ins`} right={formatToFit(balance.boughtIn, ROW_FITS)} quiet />\n        )}\n        <Card>\n          {rows.map((row, i) => (", 1)
p.write_text(s)

# ── /deductions ─────────────────────────────────────────────────────────────
d = root / 'app/deductions.tsx'
ds = d.read_text()
ds = ds.replace("  reconcile,\n", "  reconcile,\n  balanceCheck,\n", 1)
ds = ds.replace("  const anything = deductions.some((d) => d.total > 0);",
                "  const anything = deductions.some((d) => d.total > 0);\n  const inPlay = balanceCheck(resolveLedger(night.entries), night.finalCounts, []);", 1)
if OPT == 'A':
    ds = ds.replace("""      <Card>
        <RoundingBar
          mode={night.roundingMode}
          bare
          last""", """      <Card>
        <TermBar label={`In play · ${formatMoney(inPlay.boughtIn)}`} value={`${inPlay.entries} buy-ins`} bare />
        <RoundingBar
          mode={night.roundingMode}
          bare
          last""", 1)
    ds = ds.replace("import { RoundingBar } from '../src/components/RoundingBar';",
                    "import { RoundingBar } from '../src/components/RoundingBar';\nimport { TermBar } from '../src/components/TermBar';", 1)
else:
    old = '      <SectionLabel\n        text="Everyone after deductions"'
    assert old in ds
    ds = ds.replace(old, '      <SectionLabel text={`In play · ${inPlay.entries} buy-ins`} right={formatMoney(inPlay.boughtIn)} quiet />\n' + old, 1)
d.write_text(ds)
print('total prototype', OPT, 'applied')
