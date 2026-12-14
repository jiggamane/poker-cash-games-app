import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Text } from '../src/components/Text';
import { Button } from '../src/components/Button';
import { CurrencyField } from '../src/components/CurrencyField';
import { Sheet } from '../src/components/Sheet';
import { useTheme } from '../src/design/useTheme';
import { space, type } from '../src/design/tokens';
import { DEFAULT_CURRENCY } from '../src/data/currencies';
import { setClubCurrency, useClub } from '../src/lib/clubStore';

/**
 * The group's currency, changed from Settings — a sheet, because it ends with
 * a Save (`docs/09-navigation.md`).
 *
 * Until 14 December the only way to change it was O1's currency step, which is
 * the NEXT night's sheet: a group that had already played under the wrong
 * symbol had to start a game to correct it. This is the same write —
 * `setClubCurrency` — reached from where the currency is read back.
 *
 * IT IS RETROSPECTIVE BY CONSTRUCTION, NOT BY A MIGRATION. The currency is on
 * the group and nowhere else (`03-data-model.md`), every figure is drawn
 * through `lib/money.ts` at call time, and nothing is converted: every night
 * already in the book, settled or live, reads back under the new symbol at the
 * same number. Members' phones take it on their next pull (`importRoster`).
 *
 * ⚠ COPY NOT DRAWN — no board has this sheet. Title, sub and the note are
 * mine and listed in `docs/screens.md`.
 */
export default function Currency() {
  const t = useTheme();
  const club = useClub();
  const [code, setCode] = useState(club?.currency ?? DEFAULT_CURRENCY);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (club === null || busy) return;
    setBusy(true);
    try {
      if (code.toUpperCase() !== club.currency.toUpperCase()) await setClubCurrency(club.id, code);
      router.back();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="Currency"
      sub={club?.name}
      footer={
        <Button label="Save" variant="primary" disabled={club === null || busy} onPress={() => void save()} />
      }
    >
      <CurrencyField value={code} onChange={setCode} />
      <Text style={[styles.note, { color: t.muted }]}>
        Every night in this group, past ones included, is shown in the new currency. Nothing is
        converted — the numbers stay the same.
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  note: { ...type.footnote, marginTop: 8, marginHorizontal: space.card },
});
