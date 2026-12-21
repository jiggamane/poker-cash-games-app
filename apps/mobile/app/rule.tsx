import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { resolveLedger, type Money, type MoneyRule } from '@poker-club/core';
import { Button } from '../src/components/Button';
import { kindPatch, RuleFields, ruleProblem } from '../src/components/RuleFields';
import { Sheet } from '../src/components/Sheet';
import { setClubRules, setPaysKitty, useClub } from '../src/lib/clubStore';
import { deleteRule, draftRule, saveRule, standingsOf, useNight } from '../src/lib/nightStore';

/**
 * The rule editor — O5, as a route: the rules sheet opened over Tonight pushes
 * this, which is the one place in the app where two sheets stack.
 *
 * The fields themselves are `RuleFields`, because the same editor is also a
 * step inside the setup sheet, where a night does not exist yet and pushing is
 * forbidden. What differs between the two is only where the saved rule lands.
 */
export default function RuleEditor() {
  const night = useNight();
  const params = useLocalSearchParams<{
    id?: string;
    destination?: MoneyRule['destination'];
    order?: string;
    draft?: string;
    /**
     * Which kind a NEW rule opens on. Nothing in the app passes it: it exists
     * so `ui-audit.mjs` can open the editor in its tallest state — a fee
     * charged by the hour, which is the only one carrying both *Charged by*
     * and *Never more than* — and measure the sheet that holds it. Without it
     * the pass measures the two-section version for ever and the sections
     * added on 14 September are invisible to every check in the repository.
     * Ignored when editing a rule that exists.
     */
    kind?: MoneyRule['amountKind'];
    /**
     * Which layer of the chain is being edited. 'club' writes the group's
     * default, which only reaches nights opened afterwards; anything else
     * writes tonight's own snapshot, which reaches nothing but tonight.
     */
    scope?: 'club' | 'night';
  }>();

  const club = useClub();
  const forClub = params.scope === 'club';
  const existing = (forClub ? club?.rules : night?.rules)?.find((r) => r.id === params.id);

  /*
   * The night loads asynchronously, so `existing` is undefined on the first
   * render even when editing a real rule. Seeding useState with it would
   * therefore turn an edit into a brand new rule roughly whenever the app was
   * opened straight onto this screen. Instead the edit buffer starts empty and
   * the rule shown falls back to whatever has arrived — the blank one is
   * memoised so its id does not change under it on every keystroke.
   */
  const blank = useMemo(
    () => {
      const fresh = draftRule(params.destination ?? 'kitty', Number(params.order ?? '1'));
      return params.kind === undefined ? fresh : { ...fresh, ...kindPatch(params.kind) };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [edited, setEdited] = useState<MoneyRule | null>(null);
  const rule = edited ?? existing ?? blank;
  const [busy, setBusy] = useState(false);
  /* B162: who pays into the group's piggy bank, as edited here, until Save. */
  const [notPaying, setNotPaying] = useState<Set<string> | null>(null);

  const ledger = useMemo(() => (night === null ? null : resolveLedger(night.entries)), [night]);

  /* B162: the group's own rule needs no night — its people are the roster. */
  if (forClub ? club === null : night === null || ledger === null) {
    return <Sheet title="Rule">{null}</Sheet>;
  }

  const roster = (club?.members ?? []).map((m) => ({ id: m.id, name: m.name }));
  const people =
    forClub || night === null || ledger === null
      ? roster
      : standingsOf(night, ledger)
          .filter((s) => s.played)
          .map((s) => ({ id: s.id, name: s.name }));
  const spentSoFar = forClub || ledger === null ? (0 as Money) : ledger.totalExpenses;
  const problem = ruleProblem(rule, spentSoFar);
  const standingOut = new Set((club?.members ?? []).filter((m) => !m.paysKitty).map((m) => m.id));
  const out = notPaying ?? standingOut;

  async function save() {
    if (problem !== null || busy) return;
    setBusy(true);
    try {
      const saved = { ...rule, name: rule.name.trim() };
      if (forClub && club !== null) {
        const rest = club.rules.filter((r) => r.id !== saved.id);
        await setClubRules(club.id, [...rest, saved]);
        // B162: and whoever was switched in or out of the piggy bank here.
        if (saved.destination === 'kitty' && notPaying !== null) {
          for (const m of club.members) {
            const pays = !notPaying.has(m.id);
            if (pays !== m.paysKitty) await setPaysKitty(club.id, m.id, pays);
          }
        }
      } else {
        await saveRule(saved);
      }
      router.back();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={rule.name === '' ? 'New rule' : rule.name}
      footer={
        <>
          <Button
            label={problem ?? (existing === undefined ? 'Add this rule' : 'Save')}
            variant="primary"
            disabled={problem !== null || busy}
            onPress={save}
          />
          {existing !== undefined && (
            <Button
              label="Remove this rule"
              variant="destructive"
              onPress={() => {
                if (forClub && club !== null) {
                  void setClubRules(
                    club.id,
                    club.rules.filter((r) => r.id !== rule.id),
                  );
                } else {
                  void deleteRule(rule.id);
                }
                router.back();
              }}
            />
          )}
        </>
      }
    >
      <RuleFields
        rule={rule}
        onChange={(patch) => setEdited({ ...rule, ...patch })}
        people={people}
        // Everybody the night knows, not only the people at the table: a
        // collector who never sits down is written onto the night as a player
        // who is not at it, and dropping them here would quietly hand their
        // money to the group. The group's own rule: everybody on its roster.
        collectors={forClub || night === null ? roster : night.players.map((p) => ({ id: p.id, name: p.name }))}
        spent={spentSoFar}
        {...(forClub
          ? {
              payers: {
                members: roster,
                out,
                onToggle: (id: string) => {
                  const next = new Set(out);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  setNotPaying(next);
                },
              },
            }
          : {})}
      />
    </Sheet>
  );
}
