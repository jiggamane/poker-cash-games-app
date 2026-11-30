import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../src/components/Text';
import { Button } from '../src/components/Button';
import { Sheet } from '../src/components/Sheet';
import { useTheme } from '../src/design/useTheme';
import { z } from '../src/design/scale';
import { adoptHeldNights, heldFor } from '../src/lib/sync';

/**
 * NIGHTS FROM ANOTHER ACCOUNT — owner, 30 November ("ask first").
 *
 * Somebody signed in on a phone still holding another account's unsent nights
 * (`queueOwner.ts`). Nothing has been sent. Two answers:
 *   - Add them to my account — they go up under the person signed in.
 *   - Keep them on this phone — nothing is sent until the other account signs
 *     in here again. Not an action: the sheet closes and the hold stands, and
 *     Settings keeps saying so.
 * Opened by `/auth-callback` after a sign-in and by Settings' account line.
 * Draft copy, the owner's to confirm (`docs/screens.md` § Sign-in).
 */
export default function OtherAccount() {
  const t = useTheme();
  const [held, setHeld] = useState<{ email: string | null } | null | undefined>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void heldFor().then((h) => setHeld(h ?? undefined)).catch(() => setHeld(undefined));
  }, []);

  /* Nothing held (any more): nothing to ask. */
  useEffect(() => {
    if (held === undefined) router.back();
  }, [held]);

  const who = held?.email ?? 'another account';

  return (
    <Sheet
      title="Nights from another account"
      bar={[
        {
          label: busy ? 'Adding…' : 'Add them to my account',
          disabled: busy || held === null,
          onPress: () => {
            setBusy(true);
            void adoptHeldNights().finally(() => router.back());
          },
        },
      ]}
    >
      <View style={styles.page}>
        <Text style={[styles.lede, { color: t.text }]}>
          This phone has nights recorded under {who} that haven’t been sent yet.
        </Text>
        <Button label="Keep them on this phone" variant="secondary" onPress={() => router.back()} />
        <Text style={[styles.note, { color: t.muted }]}>
          Kept on this phone, nothing is sent until {who} signs in here again.
        </Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: z(20), gap: z(12) },
  lede: { fontSize: z(15), fontWeight: '400', lineHeight: z(21.75) },
  note: { fontSize: z(13), fontWeight: '400', lineHeight: z(18.85) },
});
