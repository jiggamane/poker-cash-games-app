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

/**
 * B126: the server's answer, written over this phone's note for the account
 * signed in — `my_seats()` (0032), which answers for the caller alone. Run on
 * every pull, so a seat a host reset stops being "You" and a claim whose reply
 * was lost is found. Returns the seats the server named that the note did not
 * have, or null when the server could not say (no 0032, no signal): the note
 * is then left as it was.
 */
export async function syncSeatsFromServer(): Promise<string[] | null> {
  const user = await currentUserId();
  if (user === null) return null;
  const { data, error } = await supabase.rpc('my_seats');
  if (error) return null;
  const server = ((data ?? []) as Array<{ player_id: string }>).map((r) => r.player_id);
  const before = await claimedSeats();
  const all = await readAll();
  all[user] = server;
  await AsyncStorage.setItem(SEATS_KEY, JSON.stringify(all));
  return server.filter((id) => !before.includes(id));
}

/*
 * B127 — SIGNING IN NO LONGER LEAVES A SEAT BEHIND. A seat claimed while
 * signed out belongs to this phone's anonymous key. Signing in to an EXISTING
 * account installs a different user, and the seat stayed with a key nothing
 * can sign in as again. So before the sign-in email goes out, while the phone
 * can still prove it is that key, it asks for a ticket (0032
 * `seat_move_ticket`); once the account has signed in, the ticket moves the
 * seats over (`adopt_seats`). Kept on disk: the link can land after a restart.
 */
const MOVE_KEY = 'poker-club.seat-move';

/** While still anonymous: ask for a ticket, if this key has anything to move. */
export async function prepareSeatMove(): Promise<void> {
  try {
    const { data: held } = await supabase.auth.getSession();
    if (held.session?.user.is_anonymous !== true) return;
    const { data, error } = await supabase.rpc('seat_move_ticket');
    if (error || typeof data !== 'string' || data === '') return;
    await AsyncStorage.setItem(MOVE_KEY, JSON.stringify({ token: data, from: held.session.user.id }));
  } catch {
    // No ticket: the sign-in still goes ahead, as it did before 0032.
  }
}

/** Once signed in as an account: spend the ticket, and note the seats it brought. */
export async function finishSeatMove(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(MOVE_KEY);
    if (raw === null) return;
    const { token, from } = JSON.parse(raw) as { token: string; from: string };
    const { data: held } = await supabase.auth.getSession();
    const user = held.session?.user;
    if (user === undefined || user.is_anonymous === true) return; // not signed in yet: keep it
    if (user.id === from) {
      await AsyncStorage.removeItem(MOVE_KEY); // opened an account on the same key: nothing moves
      return;
    }
    const { error } = await supabase.rpc('adopt_seats', { ticket: token });
    if (error) return; // no signal: tried again at the next sign-in event or start
    await AsyncStorage.removeItem(MOVE_KEY);
    await syncSeatsFromServer();
  } catch {
    // Left for the next try.
  }
}
