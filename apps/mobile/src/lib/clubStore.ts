import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { database } from './db';
import {
  money,
  type Money,
  type MoneyRule,
  type PlayerId,
  type RoundingMode,
  type Stakes,
} from '@poker-club/core';
import { HOST_ID, NAME_THE_HOST, RETIRED_HOST_NAMES } from './hostSeat';
import { DROP_DEMO_CAST, DROP_DEMO_CAST_ARGS, isDemoCast } from './demoCast';
import { planRekey, rekeyStatements, SEED_SEAT_IN_PLAY } from './hostRekey';
import { CLUB_NAME, isRetiredClubName } from './clubName';
import { seatStatuses, type SeatStatus } from './invites';
import { dropPlayerFromPlay, openNight, renamePlayerInPlay, setMeSeat } from './nightStore';
import { leavesThePhone } from './queueable';
import { clubForBook, rosterAdditions, sameName, type RosterPerson } from './rosterMerge';
import { aliasesFor, recordAliases } from './playerAlias';
import { withServerIds } from './ruleIds';
import { PROMOTE_CLAIMED, SET_INVITED } from './seatReconcile';
import { isSupabaseConfigured, supabase } from './supabase';
import { EMPTY_TABLE_RULES, readTableRules, type TableRules } from '@poker-club/core';
import {
  bookSettingsQueued,
  drain,
  queueBook,
  queuePlayerTerms,
  queuePlayerOpens,
  playerOpensQueued,
  playerTermsQueued,
  queueRosterPlayer,
  queueRule,
  queueRuleDelete,
  resolveAdminSeatWith,
} from './sync';

/**
 * The club, on this phone. 12-the-group.md.
 *
 * A club owns four things and nothing else: a name and a currency, a roster,
 * money rules, and a history of nights. It does NOT own a night in progress —
 * a night is a child that copies what it needs at birth and then lives on its
 * own. Everything else in this file follows from that one sentence.
 *
 * The inheritance chain is the part to get literally right:
 *
 *   this game → last game → club default → app default
 *
 * A night COPIES, it does not reference. Change the club at midnight and the
 * night running in the kitchen does not move, and a night settled last month
 * can never move. What the last game actually ran with becomes the next
 * game's suggestion — not the club's setting, which only Settings changes.
 */

/** Standing is per club: the same person can be admin here and a name there. */
export type Standing = 'admin' | 'member' | 'name_only';

export interface Member {
  id: PlayerId;
  name: string;
  standing: Standing;
  /** A link is out and has not been opened yet. A badge, never a queue. */
  invited: boolean;
  /** Off for somebody who does not pay into the piggy bank at all. */
  paysKitty: boolean;
  /**
   * Set when the PLAYER named this seat (0030): the name the admin gave it,
   * which comes back when they leave. Null while the seat carries the admin's
   * own name. R2 and R3 of `design/handoff-account-and-names/`.
   */
  adminName: string | null;
  /** The host lets them open a game here on their own — B154. */
  canOpenGames: boolean;
}

export interface Club {
  id: string;
  /**
   * The server book this club is the local copy of, once a pull has said which
   * one it is. Null on a club that has never met the server — which is every
   * club until somebody signs in, and is not a fault.
   */
  bookId: string | null;
  name: string;
  currency: string;
  /** The club's own default, which the app default fills in when unset. */
  defaultBuyIn: Money;
  rules: MoneyRule[];
  /**
   * How coarsely this group settles. Null — every club that existed before the
   * setting did — means whole dollars, which is what they have all been doing.
   *
   * It sits beside `rules` rather than inside one because it is not a rule's
   * term: it governs every rule at once, and a group that rounds to hundreds
   * rounds the bill and the piggy bank alike.
   */
  roundingMode: RoundingMode | null;
  /**
   * What this group plays at — M8's blinds and straddle, the first row of *The
   * game* on O1 and the top of the settings list on GR7.
   *
   * NULL MEANS THE GROUP HAS NEVER SAID, which is a different thing from
   * playing at the app's default, and the difference is the whole reason this
   * is nullable rather than seeded. `defaultBuyIn` learned that the hard way:
   * it stores the app default as its own value and `inheritedFor` has to
   * compare against the constant to guess whether anybody chose it.
   */
  stakes: Stakes | null;
  /**
   * How the table is run — the parameters a rules answer reads
   * (`docs/rulings.md` § 5). Every key is null until the group says, and an
   * answer that reads a null says so. LOCAL ONLY for now: nothing queues it to
   * the book, so a second phone does not see it. Step 2 of the rulings build
   * adds the column on the server and the queue op.
   */
  tableRules: TableRules;
  members: Member[];
  /**
   * The server said another account hosts this group's book — B134,
   * `hostedBy.ts`. Stamped by every pull; false on a club that has never met
   * the server, which is every group the reader made.
   */
  hostedElsewhere: boolean;
  /** That host's name as the group knows them, when the server said. */
  hostName: string | null;
  /**
   * In a group another account hosts: whether that host lets THIS account
   * open a game on its own — B154. Stamped by every pull, like the above.
   */
  opensGames: boolean;
  /** This account's own seat in the group, as the server says — B154. */
  mySeatId: string | null;
}

/** What the app falls back to when a club has said nothing. */
export const APP_DEFAULT_BUY_IN = money(500);

/**
 * And what it falls back to for the blinds.
 *
 * $5 / $5 is not invented here: it is the game O1 is drawn playing, and the
 * canonical night in the handoff is played at it. A group that plays something
 * else says so on the first night and never sees this figure again.
 */
export const APP_DEFAULT_STAKES: Stakes = {
  small: money(5),
  big: money(5),
  straddle: 'none',
  straddleAmount: null,
};

/**
 * The stakes off a `stakes_json` column, or null when the column has nothing
 * in it — which is every row written before the setting existed.
 *
 * Parsing is defensive because this column is the only one on either table
 * holding a shape rather than a scalar: a half-written row would otherwise
 * take the club list down on launch, and a club with no blinds recorded is a
 * club that inherits, which is a state the chain already knows how to be in.
 */
function readStakes(json: string | null): Stakes | null {
  if (json == null || json === '') return null;
  try {
    const raw = JSON.parse(json) as Partial<Stakes>;
    if (typeof raw.small !== 'number' || typeof raw.big !== 'number') return null;
    return {
      small: money(raw.small),
      big: money(raw.big),
      straddle: raw.straddle ?? 'none',
      straddleAmount:
        raw.straddle === undefined ||
        raw.straddle === 'none' ||
        typeof raw.straddleAmount !== 'number'
          ? null
          : money(raw.straddleAmount),
    };
  } catch {
    return null;
  }
}

/** The club's tables, on the app's one connection. See `db.ts`. */
const getDb = (): Promise<SQLite.SQLiteDatabase> =>
  database('club', async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS club (
        id             TEXT PRIMARY KEY NOT NULL,
        name           TEXT NOT NULL,
        currency       TEXT NOT NULL DEFAULT 'USD',
        default_buy_in INTEGER,
        rules_json     TEXT NOT NULL DEFAULT '[]',
        created_at     TEXT NOT NULL
      );

      -- The roster. ONE list: standing is a column, not a second table, and
      -- an outstanding invite is a flag on the row rather than a pending
      -- queue somewhere else.
      CREATE TABLE IF NOT EXISTS club_member (
        club_id   TEXT NOT NULL,
        id        TEXT NOT NULL,
        name      TEXT NOT NULL,
        standing  TEXT NOT NULL DEFAULT 'name_only',
        invited   INTEGER NOT NULL DEFAULT 0,
        pays_kitty INTEGER NOT NULL DEFAULT 1,
        -- Removing somebody keeps every night they played. The ledger keeps
        -- what they already played, always; this only stops them appearing
        -- when players are seated.
        removed   INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (club_id, id)
      );

      -- What the last session actually ran with, overrides included. It is
      -- the middle layer of the chain and nothing else reads it.
      CREATE TABLE IF NOT EXISTS club_last_game (
        club_id    TEXT PRIMARY KEY NOT NULL,
        buy_in     INTEGER,
        rules_json TEXT
      );
    `);

    /*
     * Columns a phone that already holds a club will not have.
     *
     *   book_id       — which book on the server this club is. A club is made
     *                   on the phone and a book is made by the queue, neither
     *                   ever telling the other, so a pull had no way to know
     *                   which local club a book's roster belonged to and put it
     *                   nowhere. Null until a pull matches them by name, once.
     *   rounding_mode — how coarsely the group settles, and what the last game
     *                   actually ran at. Null is whole dollars, which is what
     *                   every club has been doing.
     *
     * CREATE TABLE IF NOT EXISTS will not add a column to a phone that already
     * has the table, so these run every launch and fail on all but the first.
     * The failure is the success case.
     */
    for (const [table, column] of [
      ['club', 'book_id TEXT'],
      ['club', 'rounding_mode TEXT'],
      ['club_last_game', 'rounding_mode TEXT'],
      // The blinds and the straddle, at both layers of the chain. JSON rather
      // than four columns because they are one setting: a row holding a small
      // blind and no big one is not a state the app has words for.
      ['club', 'stakes_json TEXT'],
      ['club_last_game', 'stakes_json TEXT'],
      // How the table is run (`docs/rulings.md` § 5). One JSON column, tolerant
      // on read: a key this phone has never heard of is dropped.
      ['club', 'table_rules_json TEXT'],
      // A seat its player renamed (0030): the name the admin gave it, which
      // comes back when they leave. Null while the seat carries the admin's.
      ['club_member', 'admin_name TEXT'],
      // Whose group this is on the server — B134. 1 when another account
      // hosts the book, with that host's name beside it.
      ['club', 'hosted_elsewhere INTEGER NOT NULL DEFAULT 0'],
      ['club', 'host_name TEXT'],
      // B154 (0038): whom the host lets open a game; and, on a member's phone,
      // whether that is this account, and which seat is its own.
      ['club_member', 'can_open INTEGER NOT NULL DEFAULT 0'],
      ['club', 'opens_games INTEGER NOT NULL DEFAULT 0'],
      ['club', 'my_seat TEXT'],
    ] as const) {
      try {
        await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column};`);
      } catch {
        // Already there.
      }
    }

    /*
     * THE HOST'S OWN ROW, GIVEN THE HOST'S NAME.
     *
     * A stale seeded NIGHT is replaced on launch — `SEED_VERSION` exists for
     * exactly that — but the club seeded beside it is not: `loadClubs` seeds
     * only when there is no club at all, so the roster's copy of this person
     * keeps whichever name it met on the very first launch, for ever. A phone
     * that had already opened the app would have shown the night's new name on
     * every screen and the old one on Players, which is worse than either.
     *
     * So it is repaired here, where the columns are, and it repairs itself
     * ONCE: the WHERE clause matches only a name out of an old seed, so the
     * second launch finds nothing and a name the host typed is never touched.
     * See `hostSeat.ts`.
     */
    await db.runAsync(NAME_THE_HOST, HOST_ID, ...RETIRED_HOST_NAMES);

    /* The demo night's cast off a real roster — B141, `demoCast.ts`. Phones
       only: the browser preview IS the demo, starts empty on every load, and
       check:ui seats these people. Before the night tables exist (a store
       opened alone in a test) there is nothing to keep them for or against. */
    if (Platform.OS !== 'web') {
      try {
        await db.runAsync(DROP_DEMO_CAST, ...DROP_DEMO_CAST_ARGS);
      } catch {
        // No night tables yet.
      }
    }
  });

// ---------------------------------------------------------------------------
// The store
// ---------------------------------------------------------------------------

interface State {
  clubs: Club[];
  currentId: string | null;
}

let state: State = { clubs: [], currentId: null };
const listeners = new Set<() => void>();

const emit = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => state;

/**
 * The club, read without a hook.
 *
 * `useClub` is the same answer for a component that wants to re-render when it
 * changes. This is for the two places that cannot ask that way: `money.ts`,
 * which formats amounts inside plain functions, and anything else that needs
 * the book's own currency at call time rather than at render time.
 */
export function currentClub(): Club | null {
  const { clubs, currentId } = state;
  return clubs.find((c) => c.id === currentId) ?? clubs[0] ?? null;
}

/** Subscribe to the club from outside React. Returns the unsubscribe. */
export const onClubChange = subscribe;

/* B48: the sync binds each group's admin seat on the server, and only this
   store knows which roster row that is — `sync.ts`, beside `bindAdminSeat`. */
resolveAdminSeatWith(
  (groupName) =>
    state.clubs.find((c) => c.name === groupName)?.members.find((m) => m.standing === 'admin')?.id ?? null,
);

export function useClubs(): State {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The club everything below Home belongs to. */
export function useClub(): Club | null {
  const { clubs, currentId } = useClubs();
  return clubs.find((c) => c.id === currentId) ?? clubs[0] ?? null;
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

interface ClubRow {
  id: string;
  name: string;
  currency: string;
  default_buy_in: number | null;
  rules_json: string;
  table_rules_json?: string | null;
  book_id: string | null;
  rounding_mode: RoundingMode | null;
  stakes_json: string | null;
  hosted_elsewhere?: number | null;
  host_name?: string | null;
  opens_games?: number | null;
  my_seat?: string | null;
}

interface MemberRow {
  club_id: string;
  id: string;
  name: string;
  standing: Standing;
  invited: number;
  pays_kitty: number;
  removed: number;
  admin_name?: string | null;
  can_open?: number | null;
}

/**
 * Read every club this phone knows, seeding one from tonight if there is none.
 *
 * The seed exists because the app shipped with a night before it had a club:
 * the players at that table are its roster, and whoever is holding the phone
 * is its admin. It runs once.
 */
export async function loadClubs(seed?: {
  name: string;
  players: Array<{ id: PlayerId; name: string }>;
  rules: MoneyRule[];
  meId?: PlayerId;
}): Promise<void> {
  const db = await getDb();

  let rows = await db.getAllAsync<ClubRow>(`SELECT * FROM club ORDER BY created_at`);

  if (rows.length === 0 && seed !== undefined) {
    const id = randomUUID();
    await db.runAsync(
      `INSERT INTO club (id, name, currency, default_buy_in, rules_json, created_at)
       VALUES (?, ?, 'USD', ?, ?, ?)`,
      id,
      seed.name,
      APP_DEFAULT_BUY_IN,
      JSON.stringify(seed.rules),
      new Date().toISOString(),
    );
    /* On a phone, the demo night's cast is not the group — B141. The preview
       keeps them: it is the demo. */
    const people = seed.players.filter((p) => Platform.OS === 'web' || !isDemoCast(p.id));
    for (const p of people) {
      await db.runAsync(
        `INSERT INTO club_member (club_id, id, name, standing, invited, pays_kitty, removed)
         VALUES (?, ?, ?, ?, 0, 1, 0)`,
        id,
        p.id,
        p.name,
        p.id === seed.meId ? 'admin' : 'name_only',
      );
    }
    rows = await db.getAllAsync<ClubRow>(`SELECT * FROM club ORDER BY created_at`);
  }

  const members = await db.getAllAsync<MemberRow>(
    `SELECT * FROM club_member WHERE removed = 0 ORDER BY rowid`,
  );

  state = {
    clubs: rows.map((c) => ({
      id: c.id,
      bookId: c.book_id ?? null,
      name: c.name,
      currency: c.currency,
      defaultBuyIn: (c.default_buy_in ?? APP_DEFAULT_BUY_IN) as Money,
      rules: JSON.parse(c.rules_json) as MoneyRule[],
      roundingMode: c.rounding_mode ?? null,
      stakes: readStakes(c.stakes_json ?? null),
      tableRules: readTableRules(c.table_rules_json ?? null),
      hostedElsewhere: c.hosted_elsewhere === 1,
      hostName: c.host_name ?? null,
      opensGames: c.opens_games === 1,
      mySeatId: c.my_seat ?? null,
      members: members
        .filter((m) => m.club_id === c.id)
        .map((m) => ({
          id: m.id,
          name: m.name,
          standing: m.standing,
          invited: m.invited === 1,
          paysKitty: m.pays_kitty === 1,
          adminName: m.admin_name ?? null,
          canOpenGames: m.can_open === 1,
        })),
    })),
    currentId: state.currentId ?? rows[0]?.id ?? null,
  };
  emit();
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/**
 * Send what has just been queued, without making anybody wait for it.
 *
 * The same fire-and-forget as every ledger entry: a roster change is written to
 * the phone and is on screen before this is called, and a failure here simply
 * leaves it in the queue for the next drain. See `docs/storage-and-sync.md`.
 */
const push = (): void => {
  void drain().catch(() => {});
};

/**
 * The group's name, which is how a payload names the book — the phone never
 * learns the book's id. Null means the club is not loaded, and a payload that
 * cannot name its book is not worth queueing.
 */
const nameOfClub = (clubId: string): string | null =>
  state.clubs.find((c) => c.id === clubId)?.name ?? null;

/** One roster row, on its way to the book. Call it after `loadClubs`. */
async function queueUp(clubId: string, person: RosterPerson): Promise<void> {
  const groupName = nameOfClub(clubId);
  if (groupName === null) return;
  await queueRosterPlayer(clubId, groupName, person);
  push();
}

/**
 * What the group is SET UP as, on its way to the book.
 *
 * Called after `loadClubs`, so it reads the state the screen is now showing
 * rather than being handed the one field that changed. That is deliberate: the
 * queue holds one settings operation per club and each replaces the last, so a
 * payload naming only the currency would drop the buy-in somebody set a second
 * earlier.
 *
 * `previousName` is passed by the rename and by nothing else. The book is
 * resolved by the group's name — the phone never learns its id — so without it
 * a renamed club looks like a group the server has never heard of, and the
 * drain would make a second book and split the group across the two.
 */
async function queueSettings(clubId: string, previousName?: string): Promise<void> {
  const club = state.clubs.find((c) => c.id === clubId);
  if (club === undefined) return;

  /*
   * TWO VALUES ARE CHECKED BY THE DATABASE, so they are checked here first.
   * `book.currency_code` must be three upper-case letters and `default_buyin`
   * must be above zero; a row that fails either is refused, and a refused row
   * at the head of the queue stops every night behind it — which is B74, the
   * fault this whole change exists to end. Dropping the offending field sends
   * everything else and loses one setting instead.
   */
  const iso = /^[A-Z]{3}$/.test(club.currency.toUpperCase());

  await queueBook({
    clubId,
    groupName: club.name,
    ...(previousName === undefined ? {} : { previousName }),
    book: {
      ...(iso ? { currencyCode: club.currency.toUpperCase() } : {}),
      ...(club.defaultBuyIn > 0 ? { defaultBuyIn: club.defaultBuyIn } : {}),
      stakes: club.stakes === null ? null : JSON.stringify(club.stakes),
      roundingMode: club.roundingMode,
    },
  });
  push();
}

/** The roster row carrying this name, removed or not. The roster's own identity test. */
async function memberNamed(
  clubId: string,
  name: string,
): Promise<{ id: PlayerId; removed: number } | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; name: string; removed: number }>(
    `SELECT id, name, removed FROM club_member WHERE club_id = ?`,
    clubId,
  );
  const hit = rows.find((r) => sameName(r.name, name));
  return hit === undefined ? null : { id: hit.id, removed: hit.removed };
}

export async function switchClub(clubId: string): Promise<void> {
  state = { ...state, currentId: clubId };
  emit();
}

/** A group needs only a name; everything else has a default behind it. */
export async function createClub(input: {
  name: string;
  currency?: string;
  defaultBuyIn?: Money;
  playerNames?: readonly string[];
}): Promise<string> {
  const db = await getDb();
  const id = randomUUID();

  await db.runAsync(
    `INSERT INTO club (id, name, currency, default_buy_in, rules_json, created_at)
     VALUES (?, ?, ?, ?, '[]', ?)`,
    id,
    input.name.trim(),
    input.currency ?? 'USD',
    input.defaultBuyIn ?? APP_DEFAULT_BUY_IN,
    new Date().toISOString(),
  );

  for (const name of input.playerNames ?? []) {
    if (name.trim() === '') continue;
    const memberId = randomUUID();
    await db.runAsync(
      `INSERT INTO club_member (club_id, id, name, standing, invited, pays_kitty, removed)
       VALUES (?, ?, ?, 'name_only', 0, 1, 0)`,
      id,
      memberId,
      name.trim(),
    );
    await queueRosterPlayer(id, input.name.trim(), { id: memberId, name: name.trim() });
  }
  push();

  await loadClubs();
  await switchClub(id);
  // The group's own settings, not only its people. A book minted by the queue
  // otherwise carries a name and the server's defaults for everything else.
  await queueSettings(id);
  return id;
}

/**
 * The group's name.
 *
 * IT CARRIES THE OLD NAME WITH IT. Every payload in the queue names its book by
 * the group's name, because the phone never learns the book's own id, so a
 * rename that simply announced the new one would look to the drain like a group
 * it had never met: it would mint a second book, and the group would be split
 * across two of them with the roster in one and the next night in the other.
 */
export async function renameClub(clubId: string, name: string): Promise<void> {
  const was = state.clubs.find((c) => c.id === clubId)?.name;
  const db = await getDb();
  await db.runAsync(`UPDATE club SET name = ? WHERE id = ?`, name.trim(), clubId);
  await loadClubs();
  await queueSettings(clubId, was);
}

/**
 * Give the phone's own seat a real id — B132, `hostRekey.ts`. Signed in and
 * between games; every failure waits for the next look. Returns how many
 * clubs moved.
 */
export async function rekeyHostSeat(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const db = await getDb();
  if ((await db.getFirstAsync(SEED_SEAT_IN_PLAY, HOST_ID, HOST_ID, HOST_ID)) !== null) return 0;

  const { data: auth } = await supabase.auth.getSession();
  const me = auth.session?.user.id;
  if (me === undefined) return 0;

  const { data: seatRows, error } = await supabase.rpc('my_seats');
  if (error) return 0;
  const seats = (seatRows ?? []) as Array<{ book_id: string; player_id: string }>;
  const { data: own } = await supabase.from('book').select('id').eq('host_user_id', me);
  const hosted = new Set(((own ?? []) as Array<{ id: string }>).map((b) => b.id));

  let moved = 0;
  for (const club of state.clubs) {
    const plan = planRekey(
      { id: club.id, name: club.name, bookId: club.bookId, memberIds: club.members.map((m) => m.id) },
      seats,
      hosted,
    );
    if (plan.kind === 'wait') continue;
    const target = plan.kind === 'adopt' ? plan.target : randomUUID();
    const merge = plan.kind === 'adopt' && plan.merge;
    const name = club.members.find((m) => m.id === HOST_ID)?.name ?? '';
    await db.withTransactionAsync(async () => {
      for (const st of rekeyStatements(club.id, club.name, target, merge)) {
        await db.runAsync(st.sql, ...st.args);
      }
    });
    // A seat the server has never seen goes up; one it already has does not.
    if (plan.kind === 'mint' && name !== '') {
      await queueRosterPlayer(club.id, club.name, { id: target, name });
    }
    moved += 1;
  }

  if (moved > 0) {
    await loadClubs();
    await openNight();
  }
  return moved;
}

/**
 * A club still named out of an old seed, onto the club's name — through
 * `renameClub`, so the server's book is renamed rather than duplicated. Call it
 * after `loadClubs`; a second launch finds nothing. See `clubName.ts`.
 */
export async function retireSeedClubName(): Promise<void> {
  for (const c of state.clubs.filter((club) => isRetiredClubName(club.name))) {
    await renameClub(c.id, CLUB_NAME);
  }
}

/**
 * What money this group's book is written in — ISO 4217, one code.
 *
 * IT RENAMES THE COLUMN; IT CONVERTS NOTHING. A group keeps one book, so every
 * figure already in it — tonight's buy-ins, last month's settlement — is read
 * back under the new symbol at the same number. That is right for the case
 * this exists for (a club that was set up in dollars by the default and plays
 * in korunas) and it is why the picker says so in as many words.
 *
 * Unlike the buy-in and the rules there is no per-night layer to overrule:
 * `03-data-model.md` carries the currency on the group and nowhere else, and a
 * book whose column changed money halfway down would be unreadable.
 */
export async function setClubCurrency(clubId: string, code: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET currency = ? WHERE id = ?`, code.toUpperCase(), clubId);
  await loadClubs();
  await queueSettings(clubId);
}

export async function setClubBuyIn(clubId: string, amount: Money): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET default_buy_in = ? WHERE id = ?`, amount, clubId);
  await loadClubs();
  await queueSettings(clubId);
}

/**
 * The group's standing money rules — what the NEXT night opens with.
 *
 * `money_rule` belongs to the book, so this is the layer that actually
 * corresponds to it, and until now nothing here sent anything: the server's copy
 * of a group's rules was whatever some night happened to be born with, and a
 * rule written on GR6 between games existed on one phone only.
 *
 * Every rule is upserted and every rule that has GONE is deleted. Upserting one
 * that did not change costs nothing — an operation queued under an id it already
 * holds takes that one's place rather than following it, so the list is at most
 * one operation per rule however often this is called. Tonight's copy is sent
 * the same way, by `queueRuleChanges` in `nightStore.ts`, which additionally
 * skips a rule it can see is unchanged because it is called on every keystroke's
 * worth of edit rather than on a Save.
 */
/**
 * The rules of every group this phone hosts, given ids the server will take
 * and sent — B159, `ruleIds.ts`. Once: a second run finds nothing to rename.
 * The last game's copy is renamed the same way, so the next night opens with
 * the ids the server now has. Groups another account hosts are skipped: their
 * rules are the host's (`takeBookRules`).
 */
export async function sendRulesWithServerIds(): Promise<number> {
  const db = await getDb();
  let sent = 0;
  for (const club of state.clubs) {
    if (club.hostedElsewhere) continue;
    const { rules, renamed } = withServerIds(club.rules, randomUUID);
    if (renamed.size === 0) continue;
    const last = await db.getFirstAsync<{ rules_json: string | null }>(
      `SELECT rules_json FROM club_last_game WHERE club_id = ?`,
      club.id,
    );
    if (last?.rules_json) {
      const lastRules = (JSON.parse(last.rules_json) as MoneyRule[]).map((r) =>
        renamed.has(r.id) ? { ...r, id: renamed.get(r.id)! } : r,
      );
      await db.runAsync(
        `UPDATE club_last_game SET rules_json = ? WHERE club_id = ?`,
        JSON.stringify(lastRules),
        club.id,
      );
    }
    // Through `setClubRules`: it writes the club and queues every rule.
    await setClubRules(club.id, rules);
    sent += 1;
  }
  return sent;
}

/**
 * The host's money rules, written onto a club in a group another account
 * hosts — B154. Nothing is queued: they are the host's to change, and the
 * server would refuse them from this phone.
 */
export async function takeBookRules(clubId: string, rules: readonly MoneyRule[]): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET rules_json = ? WHERE id = ?`, JSON.stringify(rules), clubId);
  await loadClubs();
}

export async function setClubRules(clubId: string, rules: readonly MoneyRule[]): Promise<void> {
  const club = state.clubs.find((c) => c.id === clubId);
  const before = club?.rules ?? [];
  const groupName = club?.name ?? null;

  const db = await getDb();
  await db.runAsync(`UPDATE club SET rules_json = ? WHERE id = ?`, JSON.stringify(rules), clubId);
  await loadClubs();

  if (groupName === null) return;
  const kept = new Set(rules.map((r) => r.id));
  for (const rule of rules) await queueRule(clubId, groupName, rule);
  for (const rule of before) {
    if (!kept.has(rule.id)) await queueRuleDelete(clubId, groupName, rule.id);
  }
  push();
}

/**
 * How coarsely this group settles, from tomorrow.
 *
 * The club's layer of the chain, so it reaches the NEXT night and never the
 * one running in the kitchen — same as every rule beside it. Tonight's own
 * rounding is changed on tonight's money rules, which writes the session.
 */
export async function setClubRounding(
  clubId: string,
  mode: RoundingMode | null,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET rounding_mode = ? WHERE id = ?`, mode, clubId);
  await loadClubs();
  await queueSettings(clubId);
}

/**
 * The group's own blinds — GR7's *Stakes* row, and the layer O1 seeds from.
 *
 * Like every other club default this changes what the NEXT night opens with
 * and nothing about a night already running: a game copies its stakes at birth
 * and settles with what it opened with.
 */
/**
 * The group's table rules — `docs/rulings.md` § 5. Like every other club
 * default this is the group's own layer; a night does not yet take a snapshot
 * of it (step 2), so for now every answer reads the current default.
 *
 * Not queued to the book: the server has no column for it yet.
 */
export async function setClubTableRules(clubId: string, tableRules: TableRules): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET table_rules_json = ? WHERE id = ?`, JSON.stringify(tableRules), clubId);
  state = {
    ...state,
    clubs: state.clubs.map((c) => (c.id === clubId ? { ...c, tableRules } : c)),
  };
  emit();
}

export async function setClubStakes(clubId: string, stakes: Stakes): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club SET stakes_json = ? WHERE id = ?`, JSON.stringify(stakes), clubId);
  state = {
    ...state,
    clubs: state.clubs.map((c) => (c.id === clubId ? { ...c, stakes } : c)),
  };
  emit();
  await queueSettings(clubId);
}

/**
 * Add somebody by name. They exist immediately and can play the same evening —
 * naming comes first and the invite second, always.
 *
 * The row is written here, queued for the book, and that is the whole of it.
 * They reach every screen that shows people because every screen reads this
 * list: `useClub` is what GR4, GR5, the setup sheet and the seat sheet all draw
 * from, so there is nowhere else to put them.
 *
 * Somebody already on the roster under this name is HANDED BACK rather than
 * added again — including somebody who was removed, who is un-removed instead.
 * Two rows with one name is a ledger that cannot tell them apart, and the
 * server refuses it outright: `player_unique_name_per_book`.
 */
export async function addMember(clubId: string, name: string): Promise<PlayerId> {
  const db = await getDb();
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('A player needs a name.');

  const existing = await memberNamed(clubId, trimmed);
  if (existing !== null) {
    if (existing.removed === 1) {
      await db.runAsync(
        `UPDATE club_member SET removed = 0 WHERE club_id = ? AND id = ?`,
        clubId,
        existing.id,
      );
      await loadClubs();
    }
    // Queued even though nothing changed here. Every roster row added before
    // the queue carried them is on this phone and on no server, and this is
    // the one moment somebody is asking about that person by name.
    await queueUp(clubId, { id: existing.id, name: trimmed });
    return existing.id;
  }

  const id = randomUUID();
  await db.runAsync(
    `INSERT INTO club_member (club_id, id, name, standing, invited, pays_kitty, removed)
     VALUES (?, ?, ?, 'name_only', 0, 1, 0)`,
    clubId,
    id,
    trimmed,
  );
  await loadClubs();
  await queueUp(clubId, { id, name: trimmed });
  return id;
}

/**
 * The id the group already has for this name, minting one if it does not.
 *
 * What the seat sheet calls when a name is typed at the table. It used to mint
 * an id inside the NIGHT — so a player the group had known for months became a
 * second person the moment the host typed their name instead of tapping their
 * chip, with their history split between two rows nothing would ever join up.
 */
export async function rosterIdFor(clubId: string, name: string): Promise<PlayerId> {
  return addMember(clubId, name);
}

/**
 * Rename somebody, everywhere the name is.
 *
 * Three places, and they used to be one: the roster, the nights still in play,
 * and the book on the server. A rename that stopped at the roster left the old
 * name on Tonight until the night ended and on every other phone for ever.
 *
 * A settled night keeps the name it was played and paid under. See
 * `renamePlayerInPlay`.
 */
export async function renameMember(clubId: string, id: PlayerId, name: string): Promise<void> {
  const db = await getDb();
  const trimmed = name.trim();
  if (trimmed === '') return;

  const clash = await memberNamed(clubId, trimmed);
  if (clash !== null && clash.id !== id) {
    throw new Error(`${trimmed} is already on the roster.`);
  }

  await db.runAsync(
    `UPDATE club_member SET name = ? WHERE club_id = ? AND id = ?`,
    trimmed,
    clubId,
    id,
  );
  await loadClubs();
  await renamePlayerInPlay(id, trimmed);
  await queueUp(clubId, { id, name: trimmed });
}

/**
 * A seat's name, as the server has just accepted it — R1 (the player renamed
 * their own seat) and R3 (the admin put their own name back). NOT QUEUED: the
 * server already has it, and on a player's phone there is no queue that could
 * send it. Every club this phone holds the seat in, and every night still
 * running, as `renameMember` does.
 */
export async function applySeatName(id: PlayerId, name: string, adminName: string | null): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club_member SET name = ?, admin_name = ? WHERE id = ?`, name, adminName, id);
  await loadClubs();
  await renamePlayerInPlay(id, name);
}

export async function setPaysKitty(clubId: string, id: PlayerId, pays: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE club_member SET pays_kitty = ? WHERE club_id = ? AND id = ?`,
    pays ? 1 : 0,
    clubId,
    id,
  );
  await loadClubs();
  await queuePlayerTerms(clubId, { playerId: id, paysKitty: pays, removedAt: null });
  push();
}

/**
 * Bring the roster's badges up to date with the server — B47.
 *
 * `inviteMember` and `resetInvite` lived here and were never called by
 * anything, which is why the amber pill and the `· 2 invited` count could not
 * appear on any phone. They are gone; this replaces both, and it asks the
 * server rather than being told, because who has a live code and who has
 * claimed their seat are facts the server owns and the phone can only ever be
 * a stale copy of.
 *
 * IT NEVER CLEARS A BADGE IT DID NOT HEAR ABOUT. Every write is driven by a row
 * the server actually returned, so a host on a train, a signed-out build and a
 * project that refuses the key all leave the roster exactly as it was — an old
 * badge is worth more than no badge, and `2a Offline` is the screen that says
 * which it is. That is why this returns quietly rather than throwing: nothing
 * on the roster is waiting for it, and a failure here is not a failure of the
 * screen.
 *
 * IDS THAT CANNOT LEAVE THE PHONE ARE NOT ASKED ABOUT. The sample club's seats
 * are not uuids (`queueable.ts`), and sending one to a uuid column is an error
 * that would take the whole call down with it — including the real names beside
 * it.
 */
export async function reconcileSeats(clubId: string): Promise<void> {
  if (!isSupabaseConfigured) return;

  const club = state.clubs.find((c) => c.id === clubId);
  if (club === undefined) return;

  const askable = club.members.map((m) => m.id).filter(leavesThePhone);
  if (askable.length === 0) return;

  let statuses: SeatStatus[];
  try {
    statuses = await seatStatuses(askable);
  } catch {
    return;
  }
  if (statuses.length === 0) return;

  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const s of statuses) {
      await db.runAsync(SET_INVITED, s.liveCode === null ? 0 : 1, s.playerId);
      if (s.claimed) await db.runAsync(PROMOTE_CLAIMED, s.playerId);
    }
  });
  await loadClubs();
}

/**
 * Say which roster row is the person holding this phone.
 *
 * The club's admin and the reader are the same person — it is what
 * `new-night.tsx` reads to stamp `meId` onto a night, and `meId` is what makes
 * a results screen able to say "You" and My stats able to say what YOU won.
 * Until now the only admin was the one the sample night seeded, so a host who
 * removed that name and added their own had a club with no admin at all: every
 * night they recorded was stamped with nobody, and their own stats came back
 * empty with nothing on screen explaining why.
 *
 * ONE ADMIN AT A TIME. Whether a club can have two is open — `12-the-group.md`
 * § 4.1, along with how admin would be handed over — so this promotes one row
 * and demotes whoever held it to `member`: they still have the app, they no
 * longer run the club. Nothing here creates the second admin that question is
 * about.
 */
export async function makeAdmin(clubId: string, id: PlayerId): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE club_member SET standing = 'member' WHERE club_id = ? AND standing = 'admin'`,
      clubId,
    );
    await db.runAsync(
      `UPDATE club_member SET standing = 'admin' WHERE club_id = ? AND id = ?`,
      clubId,
      id,
    );
  });
  /*
   * AND THE NIGHT FOLLOWS. Standing is the club's answer to "who is holding
   * this phone" and `meId` is the night's, and until now only the first of them
   * moved — so the row this call had just named as you went on being somebody
   * else everywhere the money is: home's "What you paid", the You on the
   * results, My stats, and `useIsAdmin`, which locked the host out of the very
   * game they were recording. One tap, one answer, both places. See `setMeSeat`
   * for what it does and does not reach.
   */
  await setMeSeat(id);
  await loadClubs();
}

/**
 * How many nights each person has sat at — GR9's sub-line.
 *
 * A count of rows, not a sum of money, so it stays here: `night_player` holds
 * one row per person per session and the answer is how many distinct sessions
 * carry their id. Settled or not makes no difference — the question is how
 * long they have been part of this, and a night in progress is part of it.
 *
 * Keyed by player id, and a person with no nights is simply absent.
 */
export async function nightsPlayed(): Promise<Map<PlayerId, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; n: number }>(
    `SELECT id, COUNT(DISTINCT session_id) AS n FROM night_player GROUP BY id`,
  );
  return new Map(rows.map((r) => [r.id, r.n]));
}

/** One person's history with the club, as O2's roster row states it. */
export interface PlayHistory {
  nights: number;
  /** ISO of the most recent night they sat at, or null if they never have. */
  last: string | null;
}

/**
 * How many nights each person has sat at, and when the last one was — O2's
 * sub-line, "played 28 July · 26 nights".
 *
 * The roster is sorted most-recent-first from this, which is the whole reason
 * it exists: the six people who played last week are the six about to play
 * tonight, and a host should not scroll past a name from March to find them.
 *
 * Keyed by player id, and a person who has never played is simply absent.
 */
export async function playHistory(): Promise<Map<PlayerId, PlayHistory>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; n: number; last: string | null }>(
    `SELECT np.id AS id,
            COUNT(DISTINCT np.session_id) AS n,
            MAX(n.started_at) AS last
       FROM night_player np
       JOIN night n ON n.session_id = np.session_id
      GROUP BY np.id`,
  );
  return new Map(rows.map((r) => [r.id as PlayerId, { nights: r.n, last: r.last }]));
}

/**
 * Removing keeps their nights. Unsettled amounts stay on the night they came
 * from, and a settled night is never touched at all.
 *
 * It also takes them out of a night still in play that they had not started —
 * "stops them appearing when players are seated", which is what the roster row
 * on the seat sheet now IS. A night where they hold money keeps them.
 *
 * THE ROW ON THE SERVER STAYS, and `removed_at` is stamped on it. Nothing else
 * would do: every night that names this person still points at that row, so a
 * delete is not available and never was — which is why the book had no notion
 * of removal at all until `0014` gave it one. Without it the second phone to
 * read the book keeps offering a seat to somebody the admin took off the roster
 * a month ago, and there is nothing on either screen to say why they disagree.
 */
export async function removeMember(clubId: string, id: PlayerId): Promise<void> {
  const db = await getDb();
  await db.runAsync(`UPDATE club_member SET removed = 1 WHERE club_id = ? AND id = ?`, clubId, id);
  const paysKitty = state.clubs.find((c) => c.id === clubId)
    ?.members.find((m) => m.id === id)?.paysKitty ?? true;
  await loadClubs();
  await dropPlayerFromPlay(id);
  await queuePlayerTerms(clubId, {
    playerId: id,
    paysKitty,
    removedAt: new Date().toISOString(),
  });
  push();
}

// ---------------------------------------------------------------------------
// The roster, arriving FROM the server
// ---------------------------------------------------------------------------

/** What a book's roster did to this phone. */
export interface RosterImport {
  /** The local club it landed in — made here if there was not one. */
  clubId: string;
  /** People this phone had never heard of. */
  added: number;
}

/**
 * Fold a book's roster into this phone's.
 *
 * THE OTHER HALF OF `pull.ts`, and the half that was missing. A pull brought
 * back every night in the book and not one person: `night_player` filled up,
 * `club_member` stayed exactly as it was, and a member who had just claimed
 * their place landed on a Players screen reading "Nobody on the roster yet"
 * while their nights sat one screen away with six names in them. Nothing about
 * it looked like a failure, which is the worst kind.
 *
 * IT ADDS AND NEVER RENAMES — see `rosterAdditions`. Names travel the other
 * way, up through the queue, and a pull that also wrote them back would make
 * the two ends argue with the winner decided by whichever ran last.
 *
 * The club is stamped with the book's id the first time the two are matched, so
 * a group renamed on either side still lands in the same place next time.
 */
export async function importRoster(book: {
  id: string;
  groupName: string;
  /**
   * What the group is set up as, for a club that has to be MADE here. A club
   * this phone already has keeps its own answers untouched — settings travel
   * up through the queue exactly as names do, and writing them back would make
   * the two ends argue.
   */
  settings?: {
    currency: string | null;
    defaultBuyIn: number | null;
    stakesJson: string | null;
    roundingMode: RoundingMode | null;
  };
  players: ReadonlyArray<
    RosterPerson & {
      paysKitty?: boolean;
      removedAt?: string | null;
      /** 0030. Undefined where the server could not say (no 0030 there). */
      adminName?: string | null;
      /** 0038. Undefined where the server could not say. */
      canOpenGames?: boolean;
    }
  >;
}): Promise<RosterImport> {
  const db = await getDb();
  const clubs = await db.getAllAsync<{ id: string; name: string; book_id: string | null }>(
    `SELECT id, name, book_id FROM club ORDER BY created_at`,
  );

  let clubId = clubForBook(
    clubs.map((c) => ({ id: c.id, bookId: c.book_id, name: c.name })),
    book,
  );

  if (clubId === null) {
    clubId = randomUUID();
    await db.runAsync(
      `INSERT INTO club
         (id, name, currency, default_buy_in, rules_json, created_at, book_id,
          rounding_mode, stakes_json)
       VALUES (?, ?, ?, ?, '[]', ?, ?, ?, ?)`,
      clubId,
      book.groupName,
      book.settings?.currency ?? 'USD',
      book.settings?.defaultBuyIn ?? APP_DEFAULT_BUY_IN,
      new Date().toISOString(),
      book.id,
      book.settings?.roundingMode ?? null,
      book.settings?.stakesJson ?? null,
    );
  } else {
    await db.runAsync(`UPDATE club SET book_id = ? WHERE id = ? AND book_id IS NULL`, book.id, clubId);
    /*
     * THE CURRENCY COMES DOWN — the one setting that does. The admin changes
     * it from Settings and it is retrospective (`app/currency.tsx`), so a
     * member whose phone kept its own answer would go on reading every night
     * in the old symbol. The other settings stay as the comment above says:
     * they are standing answers for the next night, read on the admin's phone.
     * A change this phone has queued and not yet sent is newer than the
     * server's, and wins.
     */
    const code = book.settings?.currency;
    if (code != null && /^[A-Z]{3}$/.test(code) && !(await bookSettingsQueued(clubId))) {
      await db.runAsync(`UPDATE club SET currency = ? WHERE id = ? AND currency <> ?`, code, clubId, code);
    }
  }

  const known = await db.getAllAsync<{ id: string; name: string }>(
    `SELECT id, name FROM club_member WHERE club_id = ?`,
    clubId,
  );

  // B133: somebody this phone holds under its own id, and the book under
  // another, is one person — remembered, so sends and reads agree on them.
  await recordAliases(aliasesFor(known, book.players));

  // Removed people are in `known` on purpose: somebody the admin took off the
  // roster must not come back every time the book is read.
  const added = rosterAdditions(known, book.players);
  const terms = new Map(book.players.map((p) => [p.id, p]));
  for (const p of added) {
    // On the terms the book states them, which is the point of reading them
    // back: somebody the admin removed must not be offered a seat by the next
    // phone to open the group, and somebody exempt from the kitty must not
    // quietly start paying it.
    const t = terms.get(p.id);
    await db.runAsync(
      `INSERT INTO club_member (club_id, id, name, standing, invited, pays_kitty, removed)
       VALUES (?, ?, ?, 'name_only', 0, ?, ?)`,
      clubId,
      p.id,
      p.name,
      t?.paysKitty === false ? 0 : 1,
      t?.removedAt === undefined || t.removedAt === null ? 0 : 1,
    );
  }

  /*
   * THE ONE NAME THAT COMES DOWN (0030). Names travel up and a pull never
   * renames — except a name the PLAYER chose for their own seat, which the
   * admin's phone cannot have typed and must not go on drawing the old way.
   * The server holds the admin's name beside it (`admin_name`) and refuses the
   * admin's phone writing over the player's choice; this is that choice
   * arriving here. When `admin_name` comes back null the seat is the admin's
   * own again, and the name this phone already has is the one to keep.
   */
  for (const p of book.players) {
    if (p.adminName === undefined) continue;
    const mine = known.find((k) => k.id === p.id);
    if (mine === undefined) {
      if (p.adminName !== null) {
        await db.runAsync(
          `UPDATE club_member SET admin_name = ? WHERE club_id = ? AND id = ?`,
          p.adminName,
          clubId,
          p.id,
        );
      }
      continue;
    }
    if (p.adminName !== null && mine.name !== p.name) {
      await db.runAsync(
        `UPDATE club_member SET name = ?, admin_name = ? WHERE club_id = ? AND id = ?`,
        p.name,
        p.adminName,
        clubId,
        p.id,
      );
      await renamePlayerInPlay(p.id, p.name);
    } else {
      await db.runAsync(
        `UPDATE club_member SET admin_name = ? WHERE club_id = ? AND id = ?`,
        p.adminName,
        clubId,
        p.id,
      );
    }
  }

  /*
   * B154: who the host lets open a game. The server's answer comes down on
   * every pull, unless this phone holds a change to it that has not gone up —
   * then the phone's is the newer answer, as with the group's settings.
   */
  /*
   * B160: and whether they pay into the piggy bank, which now decides a figure
   * (`withStandingExemptions`). It came down only for somebody new to this
   * phone, so an answer changed on another phone never arrived.
   */
  for (const p of book.players) {
    if (p.paysKitty === undefined || (await playerTermsQueued(p.id))) continue;
    await db.runAsync(
      `UPDATE club_member SET pays_kitty = ? WHERE club_id = ? AND id = ?`,
      p.paysKitty ? 1 : 0,
      clubId,
      p.id,
    );
  }

  for (const p of book.players) {
    if (p.canOpenGames === undefined || (await playerOpensQueued(p.id))) continue;
    await db.runAsync(
      `UPDATE club_member SET can_open = ? WHERE club_id = ? AND id = ?`,
      p.canOpenGames ? 1 : 0,
      clubId,
      p.id,
    );
  }

  // Whether or not anybody was added: the club may have just been made, or
  // just been stamped, and every screen below Home reads this state.
  await loadClubs();
  return { clubId, added: added.length };
}

/**
 * Say whose group a club is on the server — B134, `hostedBy.ts`.
 *
 * Written on every pull, both ways: a group handed to this account, or a club
 * matched to the wrong book once, is put right by the next one. The host's
 * name is kept when the server could not say it this time.
 */
export async function setClubHost(
  clubId: string,
  hostedElsewhere: boolean,
  hostName: string | null,
  /** B154: whether the host lets this account open a game here, and its seat. */
  reader: { opensGames: boolean; mySeatId: string | null } = { opensGames: false, mySeatId: null },
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE club SET hosted_elsewhere = ?, host_name = CASE WHEN ? = 0 THEN NULL ELSE COALESCE(?, host_name) END,
            opens_games = ?, my_seat = COALESCE(?, my_seat)
      WHERE id = ?`,
    hostedElsewhere ? 1 : 0,
    hostedElsewhere ? 1 : 0,
    hostName,
    reader.opensGames ? 1 : 0,
    reader.mySeatId,
    clubId,
  );
  await loadClubs();
}

/**
 * Let somebody open a game in this group on their own, or stop — B154. The
 * host's to decide: the server refuses it from anybody else (0038).
 */
export async function setCanOpenGames(clubId: string, id: PlayerId, on: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE club_member SET can_open = ? WHERE club_id = ? AND id = ?`,
    on ? 1 : 0,
    clubId,
    id,
  );
  await loadClubs();
  await queuePlayerOpens(clubId, { playerId: id, canOpenGames: on });
  push();
}

// ---------------------------------------------------------------------------
// The chain
// ---------------------------------------------------------------------------

export interface Inherited {
  buyIn: Money;
  rules: MoneyRule[];
  /** How coarsely to settle. Null is whole dollars. */
  roundingMode: RoundingMode | null;
  /**
   * What the table plays at. Always answered — a night has to state its blinds
   * somewhere, so the chain runs to the app default rather than to null.
   */
  stakes: Stakes;
  /** Where the buy-in came from, for a screen that wants to say so. */
  from: 'last game' | 'club default' | 'app default';
}

/**
 * What a new night opens with: this game → last game → club default → app
 * default, read top-down and stopping at the first layer that has an answer.
 *
 * The last game's overrides become the next game's SUGGESTION, never the
 * club's setting. If the host ran a $1,000 buy-in one Friday, next Friday
 * offers $1,000 and Settings still says $500 until somebody changes it there.
 */
export async function inheritedFor(club: Club): Promise<Inherited> {
  const db = await getDb();
  const last = await db.getFirstAsync<{
    buy_in: number | null;
    rules_json: string | null;
    rounding_mode: RoundingMode | null;
    stakes_json: string | null;
  }>(
    `SELECT buy_in, rules_json, rounding_mode, stakes_json FROM club_last_game WHERE club_id = ?`,
    club.id,
  );

  /*
   * The stakes run the same three layers, and — like rounding beside them — the
   * middle layer answers only for what it actually recorded. A club_last_game
   * row written before blinds existed says nothing about them, and reading its
   * silence as an answer would let one old row outrank the group's own setting
   * for ever.
   */
  const stakes = readStakes(last?.stakes_json ?? null) ?? club.stakes ?? APP_DEFAULT_STAKES;

  if (last?.buy_in != null) {
    return {
      buyIn: last.buy_in as Money,
      /* B154: in a group another account hosts, the host's rules as the server
         holds them — not whatever this phone last ran a game with. */
      rules:
        !club.hostedElsewhere && last.rules_json
          ? (JSON.parse(last.rules_json) as MoneyRule[])
          : club.rules,
      /*
       * The middle layer answers only for what it recorded. A club_last_game
       * row written before rounding existed says nothing about it, and reading
       * its null as "whole dollars" would let one old row outrank the setting
       * the group has since made in Settings, for ever.
       */
      roundingMode: last.rounding_mode ?? club.roundingMode,
      stakes,
      from: 'last game',
    };
  }
  if (club.defaultBuyIn !== APP_DEFAULT_BUY_IN) {
    return {
      buyIn: club.defaultBuyIn,
      rules: club.rules,
      roundingMode: club.roundingMode,
      stakes,
      from: 'club default',
    };
  }
  return {
    buyIn: APP_DEFAULT_BUY_IN,
    rules: club.rules,
    roundingMode: club.roundingMode,
    stakes,
    from: 'app default',
  };
}

/**
 * Remember what a night actually ran with, the moment it opens.
 *
 * This is the write that makes "last game" mean the game as played rather than
 * the club as configured — which is the whole point of the middle layer.
 */
export async function rememberLastGame(
  clubId: string,
  buyIn: Money,
  rules: readonly MoneyRule[],
  roundingMode: RoundingMode | null = null,
  stakes: Stakes | null = null,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO club_last_game (club_id, buy_in, rules_json, rounding_mode, stakes_json)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (club_id) DO UPDATE SET buy_in = excluded.buy_in, rules_json = excluded.rules_json,
       rounding_mode = excluded.rounding_mode, stakes_json = excluded.stakes_json`,
    clubId,
    buyIn,
    JSON.stringify(rules),
    roundingMode,
    stakes === null ? null : JSON.stringify(stakes),
  );
}
