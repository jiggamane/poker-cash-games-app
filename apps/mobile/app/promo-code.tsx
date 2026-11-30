import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../src/components/Text';
import { Sheet } from '../src/components/Sheet';
import { useTheme } from '../src/design/useTheme';
import { L, z } from '../src/design/scale';
import { redeemPromoCode } from '../src/lib/plan';
import { explainSignInError } from '../src/lib/signInLink';

/**
 * A PROMO CODE, FOR AN ACCOUNT THAT ALREADY EXISTS — owner, 30 November: "On
 * Your plan". The sign-in sheet's field is only for an address with no account
 * yet, so without this a friend who signed up first and was given a code
 * afterwards had nowhere to type it. Opened from Your plan; closes back onto
 * it, which reads the plan again. Draft copy (`docs/screens.md` § Sign-in).
 */
export default function PromoCode() {
  const t = useTheme();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  async function use() {
    setError(null);
    setBusy(true);
    try {
      await redeemPromoCode(code);
      router.back();
    } catch (e) {
      setError(explainSignInError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="Promo code"
      bar={[{ label: busy ? 'Checking…' : 'Use code', disabled: busy || code.trim().length < 4, onPress: () => void use() }]}
    >
      <View style={styles.page}>
        <TextInput
          value={code}
          onChangeText={setCode}
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Promo code"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            { color: t.text, backgroundColor: t.surface, borderColor: focused ? t.text : t.outline },
            focused && styles.focused,
          ]}
        />
        {error !== null && <Text style={[styles.note, { color: t.loss }]}>{error}</Text>}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: z(20), gap: z(12) },
  note: { fontSize: z(13), fontWeight: '400', lineHeight: z(18.85) },
  input: {
    minHeight: z(48),
    fontSize: z(16),
    fontWeight: '600',
    borderWidth: 1.5,
    borderRadius: L.fieldRadius,
    paddingHorizontal: z(14),
    paddingVertical: z(12),
  },
  focused: { borderWidth: 2, paddingHorizontal: z(13.5) },
});
