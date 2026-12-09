import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../src/components/Text';
import { Sheet } from '../src/components/Sheet';
import { useTheme } from '../src/design/useTheme';
import { L, z } from '../src/design/scale';
import { supabase } from '../src/lib/supabase';
import { clearMemberships } from '../src/lib/membershipStore';
import { myName, nameRefusal, setMyName } from '../src/lib/account';

/**
 * Your name — N1–N3 and N5 of `design/handoff-account-and-names/`, approved by
 * the owner on 9 November.
 *
 * REQUIRED, the owner's word: an account with an email is asked the moment its
 * first sign-in lands (`auth-callback.tsx`), for an invite and a promo code
 * alike, and cannot go on without one. Since 0030 the server agrees — a group
 * cannot be started by an account with no name.
 *
 * Chrome B is never broken to make that true: the sheet keeps its close, and
 * closing it while the account still has no name signs the phone out again.
 * Opened from Settings → Name (N5), the account already has one, and the close
 * is an ordinary close.
 */
export default function YourName() {
  const t = useTheme();
  const [known, setKnown] = useState<string | null | undefined>(undefined);
  /* B129: the read failed (no signal). Not knowing is not "no name". */
  const [unread, setUnread] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    void myName()
      .then((n) => {
        setKnown(n);
        if (n !== null) setName(n);
      })
      .catch(() => setUnread(true));
  }, []);

  /* Required only when the server SAID there is no name. A failed read used to
     count as none, and closing the sheet then signed out an account that
     already had one (B129). */
  const required = known === null && !unread;

  function close() {
    if (required) {
      clearMemberships();
      void supabase.auth.signOut({ scope: 'local' });
    }
    router.back();
  }

  async function save() {
    setSaving(true);
    setRefusal(null);
    try {
      await setMyName(name);
      router.back();
    } catch (e) {
      setRefusal(nameRefusal(e instanceof Error ? e.message : ''));
      setSaving(false);
    }
  }

  const empty = name.trim() === '';

  return (
    <Sheet
      title="Your name"
      onClose={close}
      /* THE FULL BOARD (`your-name`, `your-name-edit`, approved): Save is the
         bar, faint until a name is typed; the field is outlined, not filled. */
      bar={[{ label: saving ? 'Saving…' : 'Save', onPress: () => void save(), disabled: empty || saving }]}
    >
      <View style={styles.body}>
        <Text style={[styles.lede, { color: t.text }]}>
          How the people you play with see you when you run a game.
        </Text>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            setRefusal(null);
          }}
          placeholder="Lena"
          placeholderTextColor={t.dim}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCapitalize="words"
          autoFocus={required}
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={() => {
            if (!empty && !saving) void save();
          }}
          style={[
            styles.input,
            { color: t.text, backgroundColor: t.surface, boxShadow: t.lift, borderColor: focused ? t.text : t.outline },
            focused && styles.focused,
          ]}
        />
        {refusal !== null && <Text style={[styles.refusal, { color: t.text }]}>{refusal}</Text>}
        {/* ⚠ UNSURE on the board. Only while the account has no name. */}
        {required && (
          <Text style={[styles.foot, { color: t.muted }]}>
            Closing this signs the phone out again. An account needs a name.
          </Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: z(14), paddingHorizontal: z(20), paddingTop: z(6) },
  lede: { fontSize: z(15), fontWeight: '400', lineHeight: z(21.75) },
  /* The kit's `.fi`: 48 tall, 12 corners, a 1.5 outline that turns to a 2 in the text colour on focus. */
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
  refusal: { fontSize: z(13), fontWeight: '500', lineHeight: z(18.9) },
  foot: { fontSize: z(13), fontWeight: '400', lineHeight: z(18.85) },
});
