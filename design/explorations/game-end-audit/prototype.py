"""THROWAWAY prototype of the v3 flow, applied to the working tree only to be
photographed, then undone with `git checkout apps/mobile`. Never committed.

Every piece it puts on a screen is a component the app already draws somewhere:
  - the scores card on Deductions becomes `SessionRow` over `settledRows()`,
    the settled night's own row (food fork, piggy, the fronter's -/+ pair);
  - the empty case is the existing note 'Nothing comes off tonight';
  - the bar is Settle up's own 'Close the session' and its own `closeNight` call;
  - the rounding row is drawn only when the night rounds, as `/settled` does.
Run:  python3 design/explorations/game-end-audit/prototype.py
"""
import os, pathlib, re, sys
HEAD = os.environ.get('PROTO_HEAD') == '1'

root = pathlib.Path(__file__).resolve().parents[3] / 'apps/mobile'
p = root / 'app/deductions.tsx'
s = p.read_text()

def cut(src, start, end, new):
    a = src.index(start)
    b = src.index(end, a) + len(end)
    return src[:a] + new + src[b:]

# 1. imports
s = s.replace("  resultFormula,\n  settle,", "  resultFormula,\n  settle,\n  settledRows,", 1)
s = s.replace("import { Step } from '../src/components/Step';",
              "import { Step } from '../src/components/Step';\n"
              "import { SessionRow } from '../src/components/SessionViews';", 1)
s = s.replace("  clearManualCharges,\n", "  clearManualCharges,\n  closeNight,\n", 1)

# 2. step labels: two steps now
s = s.replace('<Step label="2 of 3" />', '<Step label="2 of 2" />')

# 3. the scores card -> the settled night's row, only when something comes off
start = '      <SectionLabel\n        text="Everyone after deductions"'
end = "'Provisional until the host settles.'}\n      </Text>"
scores = '''      {anything ? (
        <>
      <SectionLabel
        text="Everyone after deductions"
        right={
          <View style={[styles.tag, { backgroundColor: t.raised }]}>
            <Text style={[styles.tagText, { color: t.muted }]}>PREVIEW</Text>
          </View>
        }
      />
      <Card>
        {settledRows(result.value, 'final').map((row, i, all) => (
          <SessionRow
            key={row.player.playerId}
            rank={i + 1}
            row={row}
            view="finalDetailed"
            last={i === all.length - 1}
          />
        ))}
      </Card>
      <Text style={[styles.note, { color: t.muted }]}>
        {admin
          ? 'Provisional until you settle. Tap any figure below to change it.'
          : 'Provisional until the host settles.'}
      </Text>
        </>
      ) : (
        <Text style={[styles.note, { color: t.muted }]}>Nothing comes off tonight</Text>
      )}'''
s = cut(s, start, end, scores)

# 4. drop the rounding card + destinations line; re-add the rounding row only when on
start = '      <Card>\n        <RoundingBar'
end = "`${destinations} · the bill is not in yet`}\n      </Text>"
s = cut(s, start, end, '')
s = s.replace('''            onPress={() => router.push('/money-rules')}
          />
        </Card>''', '''            onPress={() => router.push('/money-rules')}
          />
        </Card>
        {result.value.rounding.on && (
          <Card>
            <RoundingBar
              mode={night.roundingMode}
              bare
              last
              onPress={() =>
                router.push({ pathname: '/rounding', params: { scope: 'night', from: 'settle' } })
              }
            />
          </Card>
        )}''', 1)
s = s.replace("  const billIn = deductions.some(",
              "  const anything = deductions.some((d) => d.total > 0);\n  const billIn = deductions.some(", 1)

# 5. the bar closes the night, as Settle up's did (and not on the away phone)
old_bar = re.search(r"      bar=\{\[\n        \{\n          label: PAYMENTS_HIDDEN.*?\n      \]\}\n", s, re.S)
s = s[:old_bar.start()] + '''      bar={
        night.hold === 'away' || !admin
          ? undefined
          : [
              {
                label: 'Close the session',
                onPress: () => {
                  void closeNight().then(
                    () => {
                      router.dismissTo('/');
                      router.push('/settled');
                    },
                    () => {},
                  );
                },
              },
            ]
      }
''' + s[old_bar.end():]
p.write_text(s)

c = root / 'app/count-up.tsx'
cs = c.read_text().replace('<Step label="1 of 3" />', '<Step label="1 of 2" />')
c.write_text(cs)

# 6. the game figure keeps the chips-out mark Deductions already draws in front
#    of it (owner, board comment 18 Dec: "there is supposed to be icon for that
#    value"). SessionRow is shared, so /settled gets the same mark.
v = root / 'src/components/SessionViews.tsx'
vs = v.read_text()
gt = vs.index('function GameTerm')
end = vs.index('\n}\n', gt)
body = vs[gt:end]
body = body.replace("  return (\n    <Text", "  return (\n    <View style={{ flexDirection: 'row', alignItems: 'center', gap: z(4) }}>\n    <Icon name=\"chipsOut\" color={t.muted} size={z(12)} />\n    <Text", 1)
body = body.replace("    </Text>\n  );", "    </Text>\n    </View>\n  );", 1)
vs = vs[:gt] + body + vs[end:]
v.write_text(vs)

# 7. THE RULE HEAD, REDESIGNED FROM PIECES THE SCREEN ALREADY HAS (owner, board
#    comment 18 Dec: "this doesn't look good, redesign the title+edit ui"). The
#    name wrapped to two lines beside the pill and the total. Each rule now opens
#    the way THE BILL does — a SectionLabel with the figure at its right — and
#    the edit is the pencil the share rows already carry, after the figure. A rule that
#    took nothing is its label alone (B149: the head alone).
if HEAD:
    d = root / 'app/deductions.tsx'
    ds = d.read_text()
    a = ds.index('    <Card>\n      {/*\n       * THE HEAD:')
    b = ds.index('      </View>\n', ds.index('<View style={styles.blockTop}>', a)) + len('      </View>\n')
    head = """    <>
      <SectionLabel
        text={perPerson && rule !== undefined ? `${deduction.name} · ${rateLabel(rule)}` : deduction.name}
        quiet
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: z(10) }}>
            <Text style={{ fontFamily: 'head', fontSize: z(13), fontWeight: '700', fontVariant: ['tabular-nums'], color: empty ? t.muted : t.text }}>
              {empty ? '—' : formatMoney(deduction.total)}
            </Text>
            {editable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${deduction.name} · change the rule`}
                onPress={() =>
                  ruleId !== undefined &&
                  router.push({ pathname: '/rule', params: { id: ruleId } })
                }
                hitSlop={12}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Icon name="pencil" color={t.muted} size={z(15)} />
              </Pressable>
            )}
          </View>
        }
      />
      {!idle && (
    <Card>
"""
    ds = ds[:a] + head + ds[b:]
    c = ds.index('    </Card>\n  );\n}', a)
    ds = ds[:c] + '    </Card>\n      )}\n    </>\n  );\n}' + ds[c + len('    </Card>\n  );\n}'):]
    # the sentence is now the card's first line, so it takes the card's top inset
    ds = ds.replace("<Text style={[styles.blockNote, { color: t.muted }]}>\n          {empty && deduction.destination === 'bill'",
                    "<Text style={[styles.blockNote, { color: t.muted, marginTop: z(12) }]}>\n          {empty && deduction.destination === 'bill'", 1)
    d.write_text(ds)

print('prototype applied')
