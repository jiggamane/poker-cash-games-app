import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

/**
 * Which seat on this phone is the reader's own.
 *
 * X1a leads with "YOUR SEAT · You, Lena" and X1c labels one row of the table
 * **You**, so both screens need to know which of six names belongs to whoever
 * is holding the phone. Nothing they can read tells them: a member's view of
 * `player` is `id, display_name` and deliberately not `claimed_by_user_id` —
 * "a member reading the roster has no business knowing which of the others have
 * accounts" (`pullReads.ts`), and that reticence applies to their own row too.
 *
 * The one moment the answer is known for certain is the claim itself:
 * `redeem_player_invite` returns the player id it just bound. So it is written
 * down there and read back here.
 *
 * THIS IS A NOTE TO OURSELVES, NEVER A PERMISSION — the same rule
 * `rememberWatching` follows. It decides whose row to put first and whose to
 * call "You". It does not decide what may be read; the policies do that, and if
 * this value were wrong the worst outcome is a screen pointing at the wrong
 * name, not a screen showing something it should not.
 */

/*
 * B122 — ONE NOTE PER ACCOUNT, MANY SEATS IN IT. This was a single value for
 * the whole phone: claiming a seat in a second group overwrote the first, so
 * the first group lost its "You", and `membershipStore` filed the phone's own
 * plan under the wrong seat — which let a host who also sat in a friend's
 * group open a night the server then refused, and that night stayed on the
 * phone. It also outlived a sign-out and a switch of account.
 *
 * Now: the seats each account on this phone has claimed, keyed by the
 * account's user id. A screen asks which of ITS group's seats is one of them.
 */
const SEATS_KEY = 'poker-club.claimed-seats';
/** The single value this used to be, read once into the account signed in. */
const LEGACY_KEY = 'poker-club.claimed-player';

type Seats = Record<string, string[]>;

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function readAll(): Promise<Seats> {
  try {
    const raw = await AsyncStorage.getItem(SEATS_KEY);
    const parsed = raw === null ? {} : (JSON.parse(raw) as unknown);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Seats) : {};
  } catch {
    return {};
  }
}

export async function rememberClaimedSeat(playerId: string): Promise<void> {
  const user = await currentUserId();
  if (user === null) return;
  const all = await readAll();
  const mine = new Set(all[user] ?? []);
  mine.add(playerId);
  all[user] = [...mine];
  await AsyncStorage.setItem(SEATS_KEY, JSON.stringify(all));
}

/** Every seat the account signed in on this phone has claimed here. */
export async function claimedSeats(): Promise<string[]> {
  const user = await currentUserId();
  if (user === null) return [];
  const all = await readAll();
  const legacy = await AsyncStorage.getItem(LEGACY_KEY).catch(() => null);
  if (legacy !== null) {
    /* The old note belonged to whoever was signed in when it was written,
       which on every phone so far is still the user signed in now. */
    all[user] = [...new Set([...(all[user] ?? []), legacy])];
    await AsyncStorage.setItem(SEATS_KEY, JSON.stringify(all));
    await AsyncStorage.removeItem(LEGACY_KEY);
  }
  return all[user] ?? [];
}

/** Which of these seats — one group's — is this account's own, if any. */
export function ownSeatAmong(mine: readonly string[], ids: Iterable<string>): string | null {
  for (const id of ids) if (mine.includes(id)) return id;
  return null;
}

/** The same, read from the phone. */
export async function claimedSeatAmong(ids: Iterable<string>): Promise<string | null> {
  return ownSeatAmong(await claimedSeats(), ids);
}

/** Drop one seat from the note — a reset, or a seat moved to another account. */
export async function forgetClaimedSeat(playerId: string): Promise<void> {
  const all = await readAll();
  for (const user of Object.keys(all)) all[user] = (all[user] ?? []).filter((id) => id !== playerId);
  await AsyncStorage.setItem(SEATS_KEY, JSON.stringify(all));
}
