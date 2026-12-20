import { useEffect, useSyncExternalStore } from 'react';
import type * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { database } from './db';
import {
  freeze,
  money,
  nightScore,
  resolveLedger,
  seatedIn,
  settle,
  settledRows,
  thaw,
  type LedgerEntry,
  type Money,
  type MoneyRule,
  type DiscrepancyAcknowledgement,
  type Player,
  type PlayerId,
  type ResolvedLedger,
  type RoundingMode,
  type SettledTerm,
  type SettlementInput,
  type SettlementResult,
  type StoredVerification,
} from '@poker-club/core';
import { formatMoney } from './money';
import { CLAIM_LIVE_NIGHTS } from './hostSeat';
import { RENAME_GROUP_NIGHTS, RETIRED_CLUB_NAMES } from './clubName';
import { forgetRetiredNights } from './retiredNights';
import { outbox, recordEntry } from './ledgerRepo';
import {
  drain,
  queueClose,
  queueCount,
  queueCountCleared,
  queuePayment,
  queuePlayer,
  queueRule,
  queueRuleDelete,
  queueSessionEnded,
  queueSessionOpen,
  queueSessionPatch,
} from './sync';
import { closeOf } from './closing';
import { backupOf, nightsFrom, type BookBackup, type HeldNight } from './bookBackup';
import { timingOf } from './seatClock';
import { sampleSessionId } from './queueable';
import { holdOf, setHold, type Hold } from './hold';
import { sameAnswer, type ServerAnswer } from './settledElsewhere';
import {
  CURRENT_NIGHT,
  FIRST_TABLE,
  renamedForSecondTable,
  uniqueTableName,
} from './whichNight';

/**
 * The night, on this phone.
 *
 * This is the READ MODEL. The outbox is a send queue — entries leave it once
 * the server has them — so it cannot also be what the screens render from, or
 * a successful sync would empty the app. Everything the host records lands
 * here first and stays, and syncing is a separate concern that can fail all
 * evening without anybody noticing.
 *
 * Nothing in here does arithmetic. Totals, positions and settlement all come
 * from @poker-club/core, which is tested; a screen that added up its own
 * column would be a second, untested implementation of the same sum.
 */

/** The night's tables, on the app's one connection. See `db.ts`. */
const getDb = (): Promise<SQLite.SQLiteDatabase> =>
  database('night', async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS night (
        session_id  TEXT PRIMARY KEY NOT NULL,
        group_name  TEXT NOT NULL,
        started_at  TEXT NOT NULL,
        status      TEXT NOT NULL DEFAULT 'open',
        rules_json  TEXT NOT NULL,
        -- Which player row is the person holding this phone. Null until
        -- somebody claims their place; nothing in the money depends on it,
        -- only on which figures a screen calls yours.
        me_id       TEXT,
        -- The host's confirmation of money that could not be accounted for.
        -- Part of the night's record, not a UI flag: it is what allows a
        -- night that does not add up to be closed at all.
        ack_json    TEXT
      );

      CREATE TABLE IF NOT EXISTS night_player (
        session_id  TEXT NOT NULL,
        id          TEXT NOT NULL,
        name        TEXT NOT NULL,
        at_table    INTEGER NOT NULL,
        PRIMARY KEY (session_id, id)
      );

      -- Append-only, exactly as on the server: a correction is a new row.
      CREATE TABLE IF NOT EXISTS night_entry (
        session_id        TEXT NOT NULL,
        id                TEXT NOT NULL,
        seq               INTEGER NOT NULL,
        type              TEXT NOT NULL,
        player_id         TEXT,
        payer_id          TEXT,
        amount            INTEGER NOT NULL,
        corrects_entry_id TEXT,
        occurred_at       TEXT NOT NULL,
        -- What the money was for: "Pizza", "Drinks". Display only — the
        -- engine never reads it, which is why it is not on LedgerEntry.
        note              TEXT,
        -- A spend with no person behind it: 'kitty' or 'unpaid'. Mirrors the
        -- server column added in migration 0004.
        covered_by        TEXT,
        -- Ties the several fronters of one spend back into one thing bought.
        spend_group       TEXT,
        PRIMARY KEY (session_id, id)
      );

      CREATE TABLE IF NOT EXISTS night_count (
        session_id  TEXT NOT NULL,
        player_id   TEXT NOT NULL,
        amount      INTEGER NOT NULL,
        PRIMARY KEY (session_id, player_id)
      );

      -- Who has actually handed over the money — E7.
      --
      -- SETTLING AND PAYING ARE SEPARATE. The book closes at the table and the
      -- cash moves over the following week, so this is not a ledger entry and
      -- it changes no figure: a settled night stays settled whether or not
      -- anybody has paid. One row per transfer that HAS been paid; a transfer
      -- with no row here is waiting.
      --
      -- Keyed by the pair, which is safe because the settlement gives a
      -- debtor and a creditor at most one transfer between them: paying
      -- someone either finishes the debtor or empties the creditor.
      CREATE TABLE IF NOT EXISTS night_payment (
        session_id     TEXT NOT NULL,
        from_player_id TEXT NOT NULL,
        to_player_id   TEXT NOT NULL,
        paid_at        TEXT NOT NULL,
        PRIMARY KEY (session_id, from_player_id, to_player_id)
      );

      -- What a settled night settled at, frozen at the moment it closed.
      --
      -- WRITTEN FOR EVERY SETTLED NIGHT, this phone's own included. It used to
      -- be filled in only for nights arriving from the server, on the reasoning
      -- that a night this phone recorded can be recomputed from its own rows —
      -- true, and true only while settle() never changes. It changed on
      -- 3 September (commit 9321fbd, the fix for B36): the rounding step went
      -- from snapping stacks to landing positions. Any night settled at tens
      -- before that date and reopened after it would have drawn figures nobody
      -- at the table ever agreed to.
      --
      -- It is the same rule the group already has for its settings — they are
      -- the defaults a NEW game opens with, never a revision of a game already
      -- played — extended to cover the engine as well as the rules. See B53.
      CREATE TABLE IF NOT EXISTS night_settlement (
        session_id  TEXT PRIMARY KEY NOT NULL,
        computed_at TEXT NOT NULL,
        payload     TEXT NOT NULL
      );
    `);

    /*
     * Phones that already hold a night were created before the bill was
     * redrawn, and CREATE TABLE IF NOT EXISTS will not add a column to them.
     * Adding it twice is the expected outcome on every later launch, so the
     * failure is the success case and is swallowed on purpose.
     */
    for (const column of ['covered_by TEXT', 'spend_group TEXT']) {
      try {
        await db.execAsync(`ALTER TABLE night_entry ADD COLUMN ${column};`);
      } catch {
        // Already there.
      }
    }

    /*
     * What the night made of its own arithmetic — `verifyNight()`, run on this
     * device at the moment of close, and stored whether it passed or failed.
     *
     * A FAILURE IS THE WHOLE REASON IT IS WRITTEN DOWN. A check that runs,
     * fails on somebody's phone at 1am and is forgotten is a bug report nobody
     * can ever file. Null on every night closed before the check was wired up,
     * which is every night before this commit.
     */
    try {
      await db.execAsync(`ALTER TABLE night_settlement ADD COLUMN verification TEXT;`);
    } catch {
      // Already there.
    }
    for (const column of [
      'me_id TEXT',
      // Which sample night this is, or NULL if it is a real one. See
      // SEED_VERSION in data/sampleNight.
      'seed_version INTEGER',
      // Carried by nights arriving from the server. A night this phone
      // recorded has them on its session row upstream; locally they are
      // display only, which is why they may be null on every existing row.
      'stakes TEXT',
      'default_buyin INTEGER',
      'ended_at TEXT',
      // What this table is called. A club can run two at once, so the club's
      // name (group_name) is not enough to tell them apart. Null on every
      // row written before tables had names, which reads as "Tonight".
      'table_name TEXT',
      // How coarsely this night settles, copied off the club when it opened.
      // Null on every night recorded before the setting existed, and null
      // reads as whole dollars — which is exactly what those nights ran at,
      // so an old night re-derives to the figures it closed with.
      'rounding_mode TEXT',
    ]) {
      try {
        await db.execAsync(`ALTER TABLE night ADD COLUMN ${column};`);
      } catch {
        // Already there.
      }
    }

    /* Every night of a club still named out of an old seed, onto the club's
       name — here, before anything reads a night, so no screen meets the old
       one. The second launch matches nothing. See `clubName.ts`. */
    await db.runAsync(RENAME_GROUP_NIGHTS, ...RETIRED_CLUB_NAMES);

    /* Nights the owner deleted from the server, gone from home too. Their
       queue goes in the outbox's own schema step. B136, `retiredNights.ts`. */
    await db.withTransactionAsync(() => forgetRetiredNights(db, 'night'));
  });

export interface Night {
  sessionId: string;
  groupName: string;
  /**
   * What this table is called — "Tonight" while it is the only one, a name the
   * host gives it once the club is running two. Distinct per open table: it is
   * the only thing telling two cards on home apart.
   */
  tableName: string;
  startedAt: string;
  /** When the game stopped being played, set the moment counting starts. */
  endedAt?: string;
  status: 'open' | 'counting' | 'settled';
  players: Player[];
  entries: LedgerEntry[];
  /** The host's end-of-night count, for players still seated. */
  finalCounts: Map<PlayerId, Money>;
  /**
   * When each settled-up transfer was paid — E7. Keyed by `transferKey`, and
   * absent means waiting. It settles nothing: a night is settled by its
   * ledger, and this is the week afterwards.
   */
  paidAt: Map<string, string>;
  rules: MoneyRule[];
  /**
   * How coarsely this night settles — the group's rounding rule, snapshotted
   * when the night opened, exactly like the rules beside it. Null is whole
   * dollars. Changing the club's setting never moves a night already running.
   */
  roundingMode: RoundingMode | null;
  /**
   * The player row this device belongs to, when it is known. It decides whose
   * figures a screen calls yours — never what any of them are.
   */
  meId?: PlayerId;
  /** When each entry happened, which is not derivable from its seq. */
  occurredAt: Record<string, string>;
  /** What an expense was for. Display only. */
  noteOf: Record<string, string>;
  /**
   * True while this is the demo night the app seeds itself with. It exists so
   * there is a club to start from and a screen to hold against the canonical
   * frame — it is never the host's own game, and the home screen must not
   * offer it as tonight's.
   */
  seeded: boolean;
  /**
   * Set only when the count did not balance and the host confirmed what was
   * missing. Without it, `settle()` refuses to run — that refusal is the close
   * gate, and it lives in the engine so no screen can route around it.
   */
  acknowledgement?: DiscrepancyAcknowledgement;
  /**
   * What this night settled at, frozen when it closed.
   *
   * Present on a settled night and absent on a live one, which is the whole of
   * the rule: while a night is being played its figures follow its rows, and
   * the moment it is closed they stop moving for ever. Read it through
   * `settlementOf()` rather than here — that is the one place that decides
   * between the frozen answer and a live one.
   *
   * Absent on a settled night too, if it was closed before this was written
   * down or the payload will not read back. Those re-derive, exactly as the
   * whole app did until now.
   */
  settlement?: SettlementResult;
  /** What `verifyNight()` made of it at close. Absent on an older night. */
  verification?: StoredVerification;
  /**
   * Where this night is being written, when it has been part of a handover —
   * see `hold.ts`. Absent on every night that never was, which is every night
   * this phone recorded from start to finish.
   *
   * `away` is the one that changes what the screens may do: another phone
   * records it, and this one reads. Every write in this file refuses it.
   */
  hold?: Hold;
}

// ---------------------------------------------------------------------------
// The store: one night in memory, with subscribers.
//
// A module-level store rather than a React context, because these screens are
// separate routes: a provider would have to sit above the router and every
// sheet would have to be inside it. useSyncExternalStore keeps it plain.
// ---------------------------------------------------------------------------

let night: Night | null = null;
let listeners = new Set<() => void>();

const emit = () => {
  for (const l of listeners) l();
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/**
 * SEND WHAT IS QUEUED. Fire and forget — B83.
 *
 * `clubStore` has had this since the queue carried the roster, and the night
 * store had nothing: `closeNight` wrote the frozen settlement, queued
 * `session.close` and returned, and no line anywhere asked the queue to run.
 * Nothing was lost — the queue is durable and idempotent and every operation was
 * in it, in order — but a night closed with no signal sat on one phone until the
 * host's NEXT game, or until they found `Sync now` in Settings, and nothing on
 * any screen said so.
 *
 * WHY THESE FOUR CALLERS AND NOT EVERY WRITE. Everything up to the last hand is
 * followed by a buy-in, a rebuy or a cash-out, and `recordEntry` has always
 * pushed behind itself — so a night being played is up to date to its last
 * entry. The ending flow is the part with nothing behind it: counting writes
 * `night_count` and not the ledger, and the close and E7's ticks come after the
 * last entry there will ever be. Those are the writes that need to ask.
 *
 * A failure here is the ordinary case, not an error: no signal at the table is
 * normal, the queue keeps everything, and the next push sends it all in order.
 */
const push = (): void => {
  void drain().catch(() => {});
};

const snapshot = () => night;

/** The night this phone is holding, or null while it loads. */
export function useNight(): Night | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The resolved ledger, which is what almost every screen actually wants. */
export function useLedger(): ResolvedLedger | null {
  const n = useNight();
  return n === null ? null : resolveLedger(n.entries);
}

export const nameOf = (n: Night | null, id: PlayerId | null | undefined): string =>
  n?.players.find((p) => p.id === id)?.name ?? 'Someone';

/**
 * The night, as the engine wants it.
 *
 * ONE ASSEMBLY, read by every screen that settles. Ten screens were each
 * building this object by hand, which was fine while it had four fields and
 * stopped being fine the moment it had five: a screen that forgot the group's
 * rounding rule would show a different set of figures from the screen beside
 * it, and the host would have no way of telling which was the night.
 */
export function settlementInput(n: Night): SettlementInput {
  return {
    players: n.players,
    entries: n.entries,
    finalCounts: n.finalCounts,
    rules: n.rules,
    ...(n.roundingMode === null ? {} : { roundingMode: n.roundingMode }),
    /*
     * THE CLOCK, COUNTED HERE BECAUSE THE ENGINE HAS NONE. Only a fee charged
     * by the hour reads it, and a night without one settles to the same
     * figures whether it is set or not — which is every night recorded before
     * fees by the hour existed. It is passed on every night all the same, so
     * that a group which turns an hourly rule on mid-season does not discover
     * that the screens were assembling a different input from the close.
     */
    timing: timingOf(n),
    ...(n.acknowledgement ? { acknowledgedDiscrepancy: n.acknowledgement } : {}),
  };
}

/**
 * The night's figures — the ones it was closed with, if it has been closed.
 *
 * THE ONE PLACE THAT DECIDES, and every screen that draws a settlement goes
 * through it. Ten of them used to call `settle(settlementInput(night))`
 * directly, which is a live re-derivation: correct for a night in progress and
 * wrong for one that is over, because it hands a past game to whatever version
 * of the engine happens to be installed today.
 *
 * **A GROUP'S SETTINGS ARE THE DEFAULTS ITS NEXT GAME OPENS WITH.** They are
 * not a revision of a game already played. The night already carries the rules
 * and the step it opened with, so changing the club's percentage in November
 * has never moved September's night; this closes the other half of the same
 * rule, so a change to `settle()` itself cannot move it either. What the room
 * agreed and paid is what the app says for ever.
 *
 * A settled night with no frozen record — closed before this existed, or a
 * payload that will not read back — falls through to the live computation.
 * That is the behaviour the whole app had until now, so it is a floor rather
 * than a risk, and it is exactly why `Night.roundingMode` and `Night.rules`
 * were snapshotted first: those nights still re-derive to their own terms.
 *
 * THROWS WHAT `settle()` THROWS on a live night whose count does not balance,
 * which is the close gate and must keep reaching the screen. A frozen night
 * never throws — it was settled once, and that stands.
 */
export function settlementOf(n: Night): SettlementResult {
  return n.settlement ?? settle(settlementInput(n));
}

export { isTonight, FIRST_TABLE, MAIN_TABLE, tableNameProblem } from './whichNight';

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

interface NightRow {
  session_id: string;
  group_name: string;
  started_at: string;
  status: Night['status'];
  rules_json: string;
  ack_json: string | null;
  me_id: string | null;
  /** Non-null only on the sample night. See SEED_VERSION in data/sampleNight. */
  seed_version: number | null;
  table_name: string | null;
  ended_at: string | null;
  /** What a seat cost. Carried by pulled nights; null on locally started ones. */
  default_buyin: number | null;
  /**
   * The blinds, in words. The column has existed since nights carried them —
   * see the ALTER above — and this interface simply never listed it, because
   * nothing read it back until the backup did.
   */
  stakes: string | null;
  /** How coarsely to settle. Null is whole dollars. */
  rounding_mode: RoundingMode | null;
}

/**
 * Open the night on this phone, seeding one the first time.
 *
 * TEMPORARY SEED. Until groups and sessions are real, opening the app for the
 * first time creates a night from `sampleNight` so there is something to look
 * at. It runs once — after that this is the host's own data, and the seed
 * never touches it again.
 */
export async function openNight(): Promise<Night> {
  const db = await getDb();
  let row = await db.getFirstAsync<NightRow>(CURRENT_NIGHT);

  /*
   * Lay down the sample night, or replace one that has gone stale.
   *
   * The second half matters more than the first. Seeding only when the database
   * is empty means a phone keeps whichever demo night it met on its very first
   * launch, and every build after that arrives looking unchanged however much
   * the seed has moved — which is exactly what happened while this app was
   * being drawn.
   *
   * A night the host STARTED has no seed_version and is never in scope here. A
   * seeded one is demo data by definition, so replacing it loses nothing.
   */
  if (row === null || row.seed_version !== null) {
    // Loaded lazily so the sample night stays out of the main bundle; a build
    // with a real night in it never pulls the chunk at all.
    const seed = await import('../data/sampleNight');
    if (row === null || row.seed_version! < seed.SEED_VERSION) {
      if (row !== null) await forgetNight(row.session_id);
      await seedNight(seed.SEED, seed.SEED_VERSION);
      row = await db.getFirstAsync<NightRow>(CURRENT_NIGHT);
    }
  }

  night = await readNight(row!);
  emit();
  return night;
}

/**
 * Make one of the club's other tables the one every screen is looking at.
 *
 * A club can have two games open at once, and every screen below home —
 * Tonight, the bill, the ending flow — reads "the night" from this store. So
 * choosing a table on home is this call: the store swaps which night it holds,
 * and the screens that follow are about that table without knowing there was a
 * choice. It is the same load path as `openNight`, by id instead of by rule.
 */
export async function openNightById(sessionId: string): Promise<Night | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<NightRow>(
    `SELECT * FROM night WHERE session_id = ?`,
    sessionId,
  );
  if (row === null) return null;
  night = await readNight(row);
  emit();
  return night;
}

/**
 * Every table this club has open, newest first.
 *
 * Home draws one card per game, so it needs a list rather than the one night
 * the store is holding — and the figures on those cards have to agree with the
 * screens they lead to. So each one is READ AND RESOLVED THROUGH THE ENGINE,
 * exactly as the session screen does it, rather than counted with a clever
 * SELECT: a seat count derived twice is two implementations of the same sum,
 * and the one on home would be the untested one.
 *
 * There are never many. Two tables is the case this exists for, three is a
 * long night, and a settled night is not in the list at all.
 */
export interface OpenGame {
  sessionId: string;
  tableName: string;
  startedAt: string;
  endedAt: string | null;
  status: 'open' | 'counting';
  /** People with money in front of them right now. */
  seated: number;
  /** Everyone who played, which is what "2 of 6 stacks" counts against. */
  played: number;
  /** Stacks counted so far, for a night that has ended. */
  counted: number;
  /** What a seat costs at this table, when the night recorded one. */
  buyIn: Money | null;
}

let games: OpenGame[] = [];
const gameListeners = new Set<() => void>();
const gamesSnapshot = (): OpenGame[] => games;
const subscribeGames = (l: () => void): (() => void) => {
  gameListeners.add(l);
  return () => {
    gameListeners.delete(l);
  };
};

/** Re-read the list. Called whenever the night store changes underneath it. */
export async function refreshOpenGames(): Promise<OpenGame[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<NightRow>(
    `SELECT * FROM night
      WHERE status != 'settled' AND seed_version IS NULL
      ORDER BY started_at DESC`,
  );

  const next: OpenGame[] = [];
  for (const row of rows) {
    const n = await readNight(row);
    const ledger = resolveLedger(n.entries);
    const standings = standingsOf(n, ledger).filter((st) => st.played);
    next.push({
      sessionId: n.sessionId,
      tableName: n.tableName,
      startedAt: n.startedAt,
      endedAt: n.endedAt ?? null,
      status: n.status === 'counting' ? 'counting' : 'open',
      seated: standings.filter((st) => st.atTable).length,
      played: standings.length,
      counted: n.finalCounts.size,
      buyIn: (row.default_buyin as Money | null) ?? null,
    });
  }

  games = next;
  for (const l of gameListeners) l();
  return games;
}

/**
 * The tables on this phone, kept current.
 *
 * The list is derived from the same rows the night store writes, so it is
 * re-read whenever that store emits — a buy-in changes a seat count, ending a
 * night moves a card from live to counting, and neither should need a screen
 * to remember to ask again.
 */
export function useOpenGames(): OpenGame[] {
  const current = useNight();
  useEffect(() => {
    void refreshOpenGames().catch(() => {});
  }, [current]);
  return useSyncExternalStore(subscribeGames, gamesSnapshot, gamesSnapshot);
}

/** Read one night off the database. Touches nothing: the caller decides. */
async function readNight(row: NightRow): Promise<Night> {
  const db = await getDb();
  const sessionId = row.session_id;

  const players = await db.getAllAsync<{ id: string; name: string; at_table: number }>(
    `SELECT id, name, at_table FROM night_player WHERE session_id = ? ORDER BY rowid`,
    sessionId,
  );

  const entries = await db.getAllAsync<{
    id: string;
    seq: number;
    type: LedgerEntry['type'];
    player_id: string | null;
    payer_id: string | null;
    amount: number;
    corrects_entry_id: string | null;
    occurred_at: string;
    note: string | null;
    covered_by: 'kitty' | 'unpaid' | null;
    spend_group: string | null;
  }>(`SELECT * FROM night_entry WHERE session_id = ? ORDER BY seq ASC`, sessionId);

  const counts = await db.getAllAsync<{ player_id: string; amount: number }>(
    `SELECT player_id, amount FROM night_count WHERE session_id = ?`,
    sessionId,
  );

  const paid = await db.getAllAsync<{ from_player_id: string; to_player_id: string; paid_at: string }>(
    `SELECT from_player_id, to_player_id, paid_at FROM night_payment WHERE session_id = ?`,
    sessionId,
  );

  /*
   * The frozen result, if this night has one.
   *
   * `thaw` returns null for anything it cannot read — an older payload, a row
   * that was written before the Map inside a settlement was handled properly
   * (B52) — and null falls through to a live re-derivation, which is what the
   * whole app did until now. A night is never left drawing half a settlement.
   */
  const frozen = await db.getFirstAsync<{ payload: string; verification: string | null }>(
    `SELECT payload, verification FROM night_settlement WHERE session_id = ?`,
    sessionId,
  );
  const settlement = frozen === null ? null : safeParse(frozen.payload);
  const verification =
    frozen?.verification == null ? null : (safeJson(frozen.verification) as StoredVerification | null);
  const held = await holdOf(sessionId);

  return {
    sessionId,
    groupName: row.group_name,
    tableName: row.table_name ?? FIRST_TABLE,
    startedAt: row.started_at,
    ...(row.ended_at ? { endedAt: row.ended_at } : {}),
    status: row.status,
    rules: JSON.parse(row.rules_json),
    roundingMode: row.rounding_mode ?? null,
    ...(row.me_id ? { meId: row.me_id } : {}),
    players: players.map((p) => ({ id: p.id, name: p.name, atTable: p.at_table === 1 })),
    entries: entries.map((e) => ({
      id: e.id,
      seq: e.seq,
      type: e.type,
      playerId: e.player_id,
      payerId: e.payer_id,
      amount: e.amount as Money,
      correctsEntryId: e.corrects_entry_id,
      coveredBy: e.covered_by,
      spendGroup: e.spend_group,
    })),
    finalCounts: new Map(counts.map((c) => [c.player_id, c.amount as Money])),
    paidAt: new Map(paid.map((p) => [transferKey(p.from_player_id, p.to_player_id), p.paid_at])),
    occurredAt: Object.fromEntries(entries.map((e) => [e.id, e.occurred_at])),
    noteOf: Object.fromEntries(entries.filter((e) => e.note).map((e) => [e.id, e.note!])),
    seeded: row.seed_version !== null,
    ...(row.ack_json ? { acknowledgement: JSON.parse(row.ack_json) } : {}),
    ...(settlement === null ? {} : { settlement }),
    ...(verification === null ? {} : { verification }),
    ...(held === null ? {} : { hold: held.hold }),
  };
}

/** JSON that came off a disk, so it may be anything at all. */
function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A stored settlement, or null if it will not read back. See `thaw`. */
const safeParse = (text: string): SettlementResult | null => thaw(safeJson(text));

interface Seed {
  groupName: string;
  startedAt: string;
  players: Player[];
  entries: Array<Omit<LedgerEntry, 'id' | 'seq'> & { occurredAt: string; note?: string }>;
  rules: MoneyRule[];
  meId?: PlayerId;
}

/** Drop a night and everything hanging off it. Only ever a stale seed. */
async function forgetNight(sessionId: string): Promise<void> {
  const db = await getDb();
  /*
   * THE QUEUE FIRST — B56. Deleting a night's rows while its operations sat in
   * the outbox left the queue describing a night that no longer existed, and
   * for the sample night the server would never have accepted them anyway: one
   * refusal at the head of the line halts the drain in front of every real
   * night behind it. Forgetting a night forgets what was going to be said about
   * it. Outside this transaction because it is a different database.
   */
  await outbox.forgetSession(sessionId);
  await db.withTransactionAsync(async () => {
    for (const table of [
      'night_count',
      'night_entry',
      'night_payment',
      'night_player',
      'night_settlement',
    ]) {
      await db.runAsync(`DELETE FROM ${table} WHERE session_id = ?`, sessionId);
    }
    await db.runAsync(`DELETE FROM night WHERE session_id = ?`, sessionId);
  });
}

async function seedNight(seed: Seed, seedVersion: number): Promise<void> {
  const db = await getDb();
  /*
   * NOT A UUID, AND THAT IS THE MECHANISM — B56. The sample night is the
   * ACTIVE night on a fresh install, so every screen points at it, and it is
   * the one night that never queued a `session.open`: this function writes
   * local rows and calls nothing. Counting a demo stack therefore queued a
   * count for a session the server had never heard of, which is a foreign-key
   * refusal, which halts the queue in front of every real night.
   *
   * `sampleSessionId()` gives it an id the uuid gate in `sync.ts` refuses, so
   * nothing about this night is ever queued at all. It works completely on the
   * phone; it simply never leaves.
   */
  const sessionId = sampleSessionId();

  let seq = 0;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO night (session_id, group_name, started_at, status, rules_json, me_id, seed_version)
       VALUES (?, ?, ?, 'open', ?, ?, ?)`,
      sessionId,
      seed.groupName,
      seed.startedAt,
      JSON.stringify(seed.rules),
      seed.meId ?? null,
      seedVersion,
    );

    for (const p of seed.players) {
      await db.runAsync(
        `INSERT INTO night_player (session_id, id, name, at_table) VALUES (?, ?, ?, ?)`,
        sessionId,
        p.id,
        p.name,
        p.atTable ? 1 : 0,
      );
    }

    for (const e of seed.entries) {
      seq += 1;
      await db.runAsync(
        `INSERT INTO night_entry
           (session_id, id, seq, type, player_id, payer_id, amount, corrects_entry_id,
            occurred_at, note, covered_by, spend_group)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
        sessionId,
        // NAMED, not random. The seed's players already have `seed-` ids, and
        // an entry with a fresh UUID every install is the one part of the
        // fixture nothing can point at — the frame check cannot open the
        // correction sheet on a known line, and a bug report cannot name the
        // row it happened on. Ids only have to be unique within a session, and
        // a stale seed is deleted before this runs.
        `seed-entry-${seq}`,
        seq,
        e.type,
        e.playerId ?? null,
        e.payerId ?? null,
        e.amount,
        e.occurredAt,
        e.note ?? null,
        e.coveredBy ?? null,
        e.spendGroup ?? null,
      );
    }
  });

  // The seed writes straight into the ledger, so the queue has never seen
  // these seqs. Told about them, the next entry the host makes continues the
  // night's numbering instead of starting again at 1 on top of it.
  await outbox.noteSeq(sessionId, seq);
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/**
 * THE ONE REFUSAL. A night another phone is recording is read here, never
 * written: the server would refuse the row anyway, and a refused row at the
 * head of the queue is every later night on this phone going nowhere. The
 * screens remove the controls (`useIsAdmin`); this is the floor under them.
 */
export class NightIsAwayError extends Error {
  constructor() {
    super('This night is being recorded on another phone.');
  }
}

function refuseIfAway(n: Night): void {
  if (n.hold === 'away') throw new NightIsAwayError();
}

/**
 * Record one entry: locally first, then queued for the server.
 *
 * The order matters. The local write is what the host sees, and it must not
 * depend on a network that is not there — a kitchen at 1am is exactly where
 * the signal goes. `recordEntry` puts it in the outbox and returns immediately.
 */
async function append(
  draft: Omit<LedgerEntry, 'id' | 'seq'>,
  occurredAt: Date = new Date(),
  note?: string,
  id?: string,
): Promise<LedgerEntry> {
  if (night === null) throw new Error('No night is open.');
  refuseIfAway(night);
  const db = await getDb();

  const entry = await recordEntry(night.sessionId, draft, occurredAt, note, id);

  await db.runAsync(
    `INSERT INTO night_entry
       (session_id, id, seq, type, player_id, payer_id, amount, corrects_entry_id,
        occurred_at, note, covered_by, spend_group)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    night.sessionId,
    entry.id,
    entry.seq,
    entry.type,
    entry.playerId ?? null,
    entry.payerId ?? null,
    entry.amount,
    entry.correctsEntryId ?? null,
    occurredAt.toISOString(),
    note ?? null,
    entry.coveredBy ?? null,
    entry.spendGroup ?? null,
  );

  night = {
    ...night,
    entries: [...night.entries, entry],
    occurredAt: { ...night.occurredAt, [entry.id]: occurredAt.toISOString() },
    noteOf: note === undefined ? night.noteOf : { ...night.noteOf, [entry.id]: note },
  };
  emit();
  /* The row that was written, for the one caller that has to be able to point
     at it afterwards: a rebuy's Undo, which voids it by id. Every other caller
     ignores it, and none of them may edit it — the entry is already in the
     ledger by the time this returns. */
  return entry;
}

/**
 * Chips on the table, from the ledger — never a running total kept by hand.
 *
 * A buy-in seats whoever it is for. Being at the table and having money on it
 * are the same fact, and keeping them as two would let a player be charged a
 * share of the bill while officially not playing.
 */
export async function buyIn(playerId: PlayerId, amount: Money): Promise<void> {
  await seat(playerId);
  await append({ type: 'buyin', playerId, amount });
}

/**
 * Mark someone as playing tonight. Idempotent.
 *
 * QUEUED AS WELL AS WRITTEN. Their seat is a row on the server —
 * `session_seat` — and the buy-in that put them there is queued a moment later
 * with a foreign key pointing at it. Only a night OPENING used to queue seats,
 * so anybody who sat down after the first hand had their money arrive ahead of
 * the seat it belonged to, which the server refuses; the queue then halts, and
 * halts on every night behind it.
 */
export async function seat(playerId: PlayerId): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const player = night.players.find((p) => p.id === playerId);
  if (player === undefined || player.atTable) return;

  const db = await getDb();
  await db.runAsync(
    `UPDATE night_player SET at_table = 1 WHERE session_id = ? AND id = ?`,
    night.sessionId,
    playerId,
  );
  night = {
    ...night,
    players: night.players.map((p) => (p.id === playerId ? { ...p, atTable: true } : p)),
  };
  emit();

  await queuePlayer(night.sessionId, night.groupName, {
    id: playerId,
    name: player.name,
    atTable: true,
  });
}

/**
 * Put somebody in tonight's night without seating them.
 *
 * They can be in it and not playing — the treasurer who holds the piggy bank is
 * exactly that, and so is anyone who came to watch.
 *
 * THE ID COMES FROM THE ROSTER where there is one. The group's list of people
 * is `clubStore`'s, not this file's, and a night that minted its own id for
 * somebody the group already knows made a second person out of one human:
 * their nights split in two, their stats halved, and the name appearing twice
 * the moment both lists were on one screen. `rosterIdFor` resolves the name to
 * the row the group already has and hands the id down here.
 */
export async function addPlayer(name: string, playerId?: PlayerId): Promise<PlayerId> {
  if (night === null) throw new Error('No night is open.');
  refuseIfAway(night);
  const trimmed = name.trim();

  const existing = night.players.find(
    (p) => p.id === playerId || p.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (existing !== undefined) return existing.id;

  const db = await getDb();
  const id = playerId ?? randomUUID();
  await db.runAsync(
    `INSERT INTO night_player (session_id, id, name, at_table) VALUES (?, ?, ?, 0)`,
    night.sessionId,
    id,
    trimmed,
  );
  night = { ...night, players: [...night.players, { id, name: trimmed, atTable: false }] };
  emit();

  // In the book, but in no seat. `player` is a row on the book and needs no
  // session behind it, which is exactly what somebody not playing yet is.
  await queuePlayer(night.sessionId, night.groupName, { id, name: trimmed, atTable: false });
  return id;
}

/**
 * A name changed on the roster, in every night still in play.
 *
 * A SETTLED NIGHT IS NEVER TOUCHED. It is immutable — the figures were agreed
 * and paid under the names it carries — so a rename applies from here forward
 * and the book keeps what it said at the time.
 *
 * Every table still running does move, not only the one loaded: a club can run
 * two at once, and a name that changed on one screen and not the other is the
 * confusion this whole file is being joined up to end.
 */
export async function renamePlayerInPlay(id: PlayerId, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed === '') return;

  const db = await getDb();
  await db.runAsync(
    `UPDATE night_player SET name = ?
      WHERE id = ?
        AND session_id IN (SELECT session_id FROM night WHERE status != 'settled')`,
    trimmed,
    id,
  );

  if (night === null || night.status === 'settled') return;
  night = {
    ...night,
    players: night.players.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
  };
  emit();
}

/**
 * Say which seat at the table is the person holding this phone.
 *
 * WHAT IT MOVES IS WHOSE FIGURES ARE CALLED YOURS, and nothing else. Home's
 * "What you paid", the row the results screen labels You, and what My stats
 * adds up are all read off `meId`; not one figure in the ledger is touched by
 * it, and the settlement does not know it exists.
 *
 * IT USED TO BE SET ONCE, AT BIRTH, AND NEVER AGAIN. A night is stamped with
 * the club's admin when it opens, so a host who said *this is me* on their own
 * roster row halfway through a game changed the roster and nothing else: the
 * night went on attributing their buy-ins and their result to whoever the seed
 * had guessed, My stats stayed empty, and — because `useIsAdmin` asks whether
 * the club's admin IS the night's me — the host lost the controls on their own
 * live game the moment they corrected it. Saying who you are is not something
 * the app can afford to accept and ignore.
 *
 * Every table still running moves, and a settled one never does: see
 * `CLAIM_LIVE_NIGHTS`.
 */
export async function setMeSeat(id: PlayerId): Promise<void> {
  const db = await getDb();
  await db.runAsync(CLAIM_LIVE_NIGHTS, id);

  if (night === null || night.status === 'settled') return;
  night = { ...night, meId: id };
  emit();
}

/**
 * Somebody removed from the group, taken out of the nights they had not yet
 * played in.
 *
 * REMOVING KEEPS EVERY NIGHT THEY PLAYED — `12-the-group.md` is explicit, and
 * an unsettled amount stays on the night it came from. So this deletes only a
 * row that carries nothing: not at the table, no entry of theirs anywhere in
 * that night, and the night not settled. Anything else is left exactly where it
 * is, which is why this is a no-op far more often than not.
 */
export async function dropPlayerFromPlay(id: PlayerId): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `DELETE FROM night_player
      WHERE id = ?
        AND at_table = 0
        AND session_id IN (SELECT session_id FROM night WHERE status != 'settled')
        AND NOT EXISTS (
          SELECT 1 FROM night_entry e
           WHERE e.session_id = night_player.session_id
             AND (e.player_id = night_player.id OR e.payer_id = night_player.id))`,
    id,
  );

  if (night === null || night.status === 'settled') return;
  const gone =
    (await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM night_player WHERE session_id = ? AND id = ?`,
      night.sessionId,
      id,
    )) === null;
  if (!gone) return;

  night = { ...night, players: night.players.filter((p) => p.id !== id) };
  emit();
}

/**
 * Restate an entry without erasing it.
 *
 * The ledger is append-only, here and on the server, and this is why: a host
 * who mistypes $5,000 for $500 at midnight must be able to fix it, and every
 * player must still be able to see that it was fixed. A correction writes a
 * new row pointing at the old one; both stay in the feed.
 */
export async function correctEntry(entryId: string, amount: Money): Promise<void> {
  await append({ type: 'correction', correctsEntryId: entryId, amount });
}

/** The same, for an entry that should never have existed at all. */
export async function voidEntry(entryId: string): Promise<void> {
  await append({ type: 'void', correctsEntryId: entryId, amount: money(0) });
}

/**
 * A rebuy, and the id of the row it wrote.
 *
 * THE ID IS WHAT UNDO POINTS AT. The confirmation bar on Tonight holds a
 * reversal for two seconds after a quick rebuy — `RebuyConfirmation.tsx` — and
 * a reversal on this ledger is a VOID ROW against a named entry, never a
 * delete. So the caller has to be handed the entry it just made; asking the
 * store for "the newest rebuy" afterwards would be a guess, and a wrong guess
 * would void somebody else's money.
 */
export async function rebuy(playerId: PlayerId, amount: Money): Promise<string> {
  const entry = await append({ type: 'rebuy', playerId, amount });
  return entry.id;
}

/**
 * They have taken their chips and the seat is closed.
 *
 * AND THE COUNT OF THAT STACK IS SPENT — B85, and this is where the night of
 * 20 September went wrong. The host counted Andro at ₾4,100 while he sat there,
 * he cashed out for the same ₾4,100 eight minutes later, and the count stayed
 * behind him: `reconcile` added it to the chips on the table and the close gate
 * refused a night that was exactly right. `ledger.ts` now reads past a count
 * like that wherever it adds counts up, so this is belt as well as braces —
 * but it is the braces that matter for the case the engine cannot see. A
 * player who cashes out and BUYS BACK IN is seated again, and a stale count
 * from the sitting before would be taken for the stack now in front of them,
 * on a screen that would say every stack was counted.
 *
 * THE LEDGER IS UNTOUCHED. The cash-out entry is the record of where those
 * chips went; the count was the host's note about the stack while it sat on the
 * table, and that note is now about nothing. Nothing is rewritten and no entry
 * is removed — the append-only rule is about the LEDGER, and `final_count` is
 * not in it.
 */
export async function cashOut(playerId: PlayerId, amount: Money): Promise<void> {
  await append({ type: 'cashout', playerId, amount });
  await clearFinalCount(playerId);
}

/**
 * Forget the count of a stack that has left the table. B85.
 *
 * Silent when there is nothing to forget, because that is the common case: most
 * players cash out without ever having been counted, and a queue op per
 * cash-out would be noise on every night the bug cannot happen on.
 */
async function clearFinalCount(playerId: PlayerId): Promise<void> {
  if (night === null || !night.finalCounts.has(playerId)) return;

  const db = await getDb();
  await db.runAsync(
    'DELETE FROM night_count WHERE session_id = ? AND player_id = ?',
    night.sessionId,
    playerId,
  );
  await queueCountCleared(night.sessionId, playerId);

  const finalCounts = new Map(night.finalCounts);
  finalCounts.delete(playerId);
  night = { ...night, finalCounts };
  emit();

  /* The same reason `setFinalCount` does it: an acknowledgement is about a
     total that no longer exists the moment the counted total moves. */
  if (night.acknowledgement !== undefined) await setAcknowledgement(null);
  push();
}

/**
 * Something somebody bought for the table.
 *
 * The bill rule's own `amount` is never used for a reimbursing bill — the
 * engine takes the real sum of these entries — so adding one here changes what
 * is charged at settle-up without anybody editing a rule.
 */
/**
 * Who fronted a spend — the four cases from 11-bill-and-piggy-bank.md.
 *
 * `players` carries one row per fronter, and those rows must sum to the spend:
 * that is what lets each of them be repaid exactly what they put in. `kitty`
 * and `unpaid` have nobody to repay, which is why they are the other shape
 * rather than a player row with a funny id.
 */
export type Cover =
  | { kind: 'players'; shares: Array<{ playerId: PlayerId; amount: Money }> }
  | { kind: 'kitty' }
  | { kind: 'unpaid' };

export class SpendError extends Error {}

/**
 * Add a spend to tonight's bill. L2.
 *
 * The time is stamped here, on save — there is no time field on the screen and
 * no way to back-date a round of drinks. A spend covered by several people
 * becomes several entries sharing one `spendGroup`, because the ledger records
 * money moving from a person, and two people fronting a bar tab is two
 * movements even though it was one bar tab.
 */
export async function addSpend(amount: Money, note: string, cover: Cover): Promise<void> {
  const at = new Date();
  const text = note.trim();

  if (cover.kind !== 'players') {
    await append({ type: 'expense', amount, coveredBy: cover.kind }, at, text);
    return;
  }

  const shares = cover.shares.filter((s) => s.amount > 0);
  if (shares.length === 0) throw new SpendError('Nobody is down for any of it.');

  const fronted = shares.reduce((sum, s) => sum + s.amount, 0);
  if (fronted !== amount) {
    throw new SpendError(
      `The fronted amounts come to ${formatMoney(fronted as Money)}, not ${formatMoney(amount)}.`,
    );
  }

  // One entry is the whole spend and needs no group; several do.
  const group = shares.length === 1 ? undefined : randomUUID();
  for (const s of shares) {
    await append(
      {
        type: 'expense',
        amount: s.amount,
        payerId: s.playerId,
        ...(group === undefined ? {} : { spendGroup: group }),
      },
      at,
      text,
    );
  }
}

/** A night as it appears in a list of your own — 1A/1B, and My stats. */
export interface MyNight {
  sessionId: string;
  groupName: string;
  /** "Thu 13 August". */
  date: string;
  /** "13/8", for the chart's axis. */
  short: string;
  /** "20:05 – 00:15", or the start alone while the night is still running. */
  times: string;
  /** False for a night of this club you sat out. */
  played: boolean;
  /** Your net after deductions. Zero on a night you did not play. */
  result: Money;
  /** When it started, ISO — what `myStats` counts calendar months by. */
  startedAt: string;
  /** How long the table ran, in minutes. Zero while it is still running. */
  minutes: number;
  /** How many people the settlement drew a row for — the list's annotation. */
  players: number;
  /**
   * WHERE THAT RESULT CAME FROM — what you put on the table, what you took off
   * it, and what the evening's rules took, as the same `SettledTerm[]` the
   * results row is drawn from.
   *
   * It is here rather than worked out on the list because it IS the results
   * row: `/stats` and `/games` draw a night with `ScoreBreakdown`, the same
   * component `/settled` draws a player with, and a list that assembled its own
   * terms would be the second implementation the results screen was just
   * consolidated out of. Empty on a night you sat out — there is nothing to
   * itemise, and the row draws no chevron.
   */
  terms: SettledTerm[];
}

/**
 * ONE NIGHT OF YOURS, as a list of your own reads it.
 *
 * Pure, and takes a `Night` rather than reaching for the store, because it is
 * called once per night by the book reader below and once is not the interesting
 * number. Returns null for a night that is not yours to have a result on: one
 * still being played, and the sample night, which is a demo and never anybody's.
 */
function nightAsMine(night: Night): MyNight | null {
  if (night.seeded || night.status !== 'settled') return null;

  const started = new Date(night.startedAt);

  let result = 0 as Money;
  let played = false;
  /* The row's own terms, off the same settlement the result comes off. A night
     that will not settle has neither. */
  let terms: SettledTerm[] = [];
  /* How many the night had, off the same list the results screen draws: a
     count of `result.players` would include the piggy bank's own envelope. */
  let players = 0;

  if (night.meId !== undefined) {
    try {
      /* THE FROZEN ONE, through `settlementOf`. A lifetime total that
         re-derives every past night is a lifetime total that can change when
         the engine does — the one figure in the app somebody would notice
         moving and have no way to explain. */
      const settled = settlementOf(night);
      const me = settled.players.find((p) => p.playerId === night.meId);
      if (me !== undefined) {
        /*
         * THE SCORE, NOT THE BALANCE — B27, and the same figure E6 prints.
         * A host who collects the piggy bank ends the night holding the room's
         * money, which `finalPosition` includes and which is not a result: on
         * a lifetime total it is the one figure that compounds, a club's float
         * banked as winnings every night they held it.
         */
        result = nightScore(settled, night.meId).score;
        /* `final` and not `table` — the figure beside it is the one after the
           evening, so the terms under it have to be the evening's too. */
        const rows = settledRows(settled, 'final');
        terms = rows.find((r) => r.player.playerId === night.meId)?.terms ?? [];
        players = rows.length;
        played = true;
      }
    } catch {
      // A night that will not settle has no result to show. It still appears,
      // as a night you were at, with no figure beside it.
      played = false;
    }
  }

  /*
   * THE NIGHT'S OWN CLOSE FIRST — `endedAt`, which the host sets on `/end-time`
   * and which `/settled` already prints. The last entry is only the fallback.
   *
   * ⚠ IT WAS THE LAST ENTRY ALONE, and that is B104. A late change made the
   * next afternoon is an entry, so a night that finished at one in the morning
   * read as a sixteen-hour sitting, and My stats' period hours carried every
   * hour of it. The highest `seq`'s stamp is not even the latest stamp: a
   * correction can be backdated.
   */
  const last = [...night.entries].sort((a, b) => b.seq - a.seq)[0];
  const ended =
    night.endedAt ?? (last === undefined ? undefined : night.occurredAt[last.id]);

  return {
    sessionId: night.sessionId,
    groupName: night.groupName,
    date: started.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }),
    short: `${started.getDate()}/${started.getMonth() + 1}`,
    times:
      ended === undefined
        ? hhmm(night.startedAt)
        : `${hhmm(night.startedAt)} – ${hhmm(ended)}`,
    played,
    result,
    startedAt: night.startedAt,
    minutes:
      ended === undefined
        ? 0
        : Math.max(0, Math.round((Date.parse(ended) - started.getTime()) / 60_000)),
    terms,
    players,
  };
}

// ---------------------------------------------------------------------------
// The book: every night this phone holds, for Sessions and My stats.
// ---------------------------------------------------------------------------

/**
 * EVERY NIGHT OF YOURS, newest first.
 *
 * ⚠ IT USED TO BE THE ONE NIGHT THE STORE WAS HOLDING, and that is B79. The
 * phone has held many for as long as `importNights` has existed — a pull writes
 * every night on the server into the same `night` table a host's own games are
 * recorded in — and the two screens that read them both went through
 * `myNights(night)`, which took the single night the store had open and
 * returned a list of at most one. So a host who had played nine games saw the
 * ninth, a member who claimed a seat and pulled their whole book saw none of it
 * (B80, for a second reason), and the eight rows either of them was actually
 * looking at were `SAMPLE_HISTORY`: invented nights, in two invented groups,
 * that nobody had ever played.
 *
 * Nothing was lost and nothing broke. The nights were on the phone, in the
 * right table, with the right rows, and the app was not asking for them.
 *
 * READ AND RESOLVED THROUGH THE ENGINE, one at a time, exactly as
 * `refreshOpenGames` does it and for the same reason: a result worked out by
 * this function would be a second implementation of the settlement, and the one
 * on the history screen would be the untested one.
 *
 * There are never many. A home game is a night a week, and a club with five
 * years behind it is a few hundred rows.
 */
export async function readMyNights(): Promise<MyNight[]> {
  const db = await getDb();
  /*
   * `seed_version IS NULL` IS THE WHOLE OF "ENTERED BY ME" — the same clause
   * `refreshOpenGames` filters on. The sample night is demo data, it is the one
   * night that never leaves the phone (see `seedNight`), and it must never be
   * counted into somebody's lifetime figures. `nightAsMine` checks it again off
   * the row it read, so a caller that finds another way in still cannot.
   */
  const rows = await db.getAllAsync<NightRow>(
    `SELECT * FROM night
      WHERE seed_version IS NULL AND status = 'settled'
      ORDER BY started_at DESC`,
  );

  const mine: MyNight[] = [];
  for (const row of rows) {
    const one = nightAsMine(await readNight(row));
    if (one !== null) mine.push(one);
  }
  return mine;
}

/**
 * EVERY NIGHT THIS PHONE HOLDS, as a file somebody can keep.
 *
 * The third copy. The phone has the book and the server has it again, and until
 * this existed that was all: nothing left the app in a form anybody could keep,
 * so a phone lost before its queue drained took the night with it.
 *
 * SEEDED NIGHTS ARE NOT IN IT, the same clause every other reader here filters
 * on. A backup is of what was played.
 *
 * Whole nights, not settled ones — a game still running is exactly what you
 * would want back after dropping the phone mid-evening, and `importNights`
 * takes it.
 */
export async function readBackup(exportedAt: Date = new Date()): Promise<BookBackup> {
  const db = await getDb();
  const rows = await db.getAllAsync<NightRow>(
    `SELECT * FROM night WHERE seed_version IS NULL ORDER BY started_at ASC`,
  );

  const held: HeldNight[] = [];
  for (const row of rows) {
    const n = await readNight(row);
    held.push({
      ...n,
      tableName: row.table_name,
      stakes: row.stakes ?? null,
      defaultBuyIn: row.default_buyin,
    });
  }
  return backupOf(held, exportedAt.toISOString());
}

/**
 * Put a backup back.
 *
 * `importNights` is the pull's own path and it SKIPS a night this phone already
 * has, so restoring is additive and safe to run twice — which matters, because
 * the moment somebody reaches for this they are already having a bad day and
 * will not be sure whether the first attempt worked.
 *
 * Returns how many nights were new, or null if the text was not a backup at
 * all. Refusing is the common case, not the exceptional one: the wrong
 * clipboard is one tap away.
 */
export async function restoreBackup(text: string): Promise<number | null> {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  const nights = nightsFrom(payload);
  if (nights === null) return null;
  return importNights(nights);
}

let book: MyNight[] = [];
const bookListeners = new Set<() => void>();
const bookSnapshot = (): MyNight[] => book;
const subscribeBook = (l: () => void): (() => void) => {
  bookListeners.add(l);
  return () => {
    bookListeners.delete(l);
  };
};

/** Re-read the book. Called whenever the night store changes underneath it. */
export async function refreshMyNights(): Promise<MyNight[]> {
  book = await readMyNights();
  for (const l of bookListeners) l();
  return book;
}

/**
 * The book, kept current — what Sessions and My stats both read.
 *
 * ONE HOOK FOR BOTH SCREENS, which is the point `readBook` in `myStats.ts` was
 * making and could not keep: two screens assembling the same history two ways
 * is how `See all` came to lead from a list of eight nights to a list of none.
 * They now cannot hold different books, because there is one.
 *
 * Re-read whenever the night store emits, for the reason `useOpenGames` gives:
 * closing a night adds a row to this list, and no screen should have to
 * remember to ask again.
 */
export function useMyNights(): MyNight[] {
  const current = useNight();
  useEffect(() => {
    void refreshMyNights().catch(() => {});
  }, [current]);
  return useSyncExternalStore(subscribeBook, bookSnapshot, bookSnapshot);
}

const hhmm = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** One thing the night bought, however many people put money towards it. */
export interface Spend {
  /** The group id where there is one, else the single entry's id. */
  id: string;
  entryIds: string[];
  amount: Money;
  /** May be empty — a spend with no note shows as its amount alone. */
  note: string;
  /** "21:48", which is when it was stamped on save. */
  at: string;
  occurredAt: string;
  coveredBy: 'kitty' | 'unpaid' | null;
  fronters: Array<{ playerId: PlayerId; amount: Money }>;
}

/**
 * The bill, as spends rather than as ledger rows.
 *
 * Several people fronting one bar tab is several movements of money and so
 * several entries — that is what makes each of them repaid exactly what they
 * put in — but it is one line on the bill, so they are gathered back up here.
 * Voided entries drop out entirely; the ledger keeps them, the bill does not.
 */
export function spendsOf(night: Night, ledger: ResolvedLedger): Spend[] {
  const spends = new Map<string, Spend>();

  for (const e of ledger.entries) {
    if (e.type !== 'expense' || e.voided) continue;

    const id = e.spendGroup ?? e.id;
    const at = night.occurredAt[e.id] ?? night.startedAt;
    const existing = spends.get(id);

    if (existing === undefined) {
      spends.set(id, {
        id,
        entryIds: [e.id],
        amount: e.amount,
        note: night.noteOf[e.id] ?? '',
        at: new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        occurredAt: at,
        coveredBy: e.coveredBy ?? null,
        fronters: e.payerId ? [{ playerId: e.payerId, amount: e.amount }] : [],
      });
      continue;
    }

    existing.entryIds.push(e.id);
    existing.amount = (existing.amount + e.amount) as Money;
    if (e.payerId) existing.fronters.push({ playerId: e.payerId, amount: e.amount });
  }

  return [...spends.values()].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

/**
 * Take a spend off the bill. L3.
 *
 * Nothing is deleted: a void is a new row against each entry of the spend, and
 * the original lines stay in the ledger where anybody can still see what was
 * claimed and when it was withdrawn.
 */
export async function voidSpend(entryIds: readonly string[]): Promise<void> {
  for (const id of entryIds) await voidEntry(id);
}

/**
 * Seat someone who was not playing, and log their first buy-in.
 *
 * One act, not two: a player with no buy-in is not at the table, and the
 * design's button says so — "Seat Kuba · log buy-in".
 */
export async function seatAndBuyIn(
  name: string,
  amount: Money,
  playerId?: PlayerId,
): Promise<PlayerId> {
  const id = await addPlayer(name, playerId);
  await buyIn(id, amount);
  return id;
}

/**
 * How one transfer is named, in the one place that decides it.
 *
 * The settlement is recomputed from the ledger every time anybody looks at it,
 * so a payment cannot point at a transfer by identity — there isn't one. It
 * points at the pair, and this is the only spelling of that.
 */
export const transferKey = (from: PlayerId, to: PlayerId): string => `${from}>${to}`;

/**
 * Tick one transfer paid, or tick it back off — E7.
 *
 * NOT A LEDGER ENTRY, and deliberately not append-only: nothing about the
 * night's result depends on it, so there is nothing here that needs to be
 * unfalsifiable. The book closed at the table; this is the cash arriving over
 * the following week.
 *
 * IT GOES BOTH WAYS, which is the point. A row of ticks that only ever fills
 * up is a row nobody dares tap: the host is one mis-tap from a night that says
 * Petr has paid when Petr has not, with no way back. So `paid` is a state the
 * host sets, not an event they file — passing false deletes the row and the
 * transfer is waiting again, exactly as if it had never been touched.
 *
 * There is nothing to lose by deleting it. The row carries one fact, the time
 * of a tap, and it is the tap that was wrong.
 */
export async function setPaid(from: PlayerId, to: PlayerId, paid: boolean): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const db = await getDb();
  if (paid) {
    await db.runAsync(
      `INSERT INTO night_payment (session_id, from_player_id, to_player_id, paid_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (session_id, from_player_id, to_player_id) DO NOTHING`,
      night.sessionId,
      from,
      to,
      new Date().toISOString(),
    );
  } else {
    await db.runAsync(
      `DELETE FROM night_payment
        WHERE session_id = ? AND from_player_id = ? AND to_player_id = ?`,
      night.sessionId,
      from,
      to,
    );
  }
  const row = await db.getFirstAsync<NightRow>(
    `SELECT * FROM night WHERE session_id = ?`,
    night.sessionId,
  );
  if (row === null) return;
  night = await readNight(row);
  emit();

  /*
   * AND IT LEAVES THE PHONE, since `transfer_payment` exists to receive it.
   * These ticks were the last thing the app collected and never sent: a host
   * who reinstalls after a night has been settled but not yet paid for gets
   * every figure back and no memory of who has handed over the money, which is
   * the one question that row of ticks exists to answer.
   *
   * It changes no figure — nothing in `packages/core` reads it — so this is
   * still the same night whether it arrives or not.
   */
  await queuePayment({
    sessionId: night.sessionId,
    fromPlayerId: from,
    toPlayerId: to,
    paidAt: night.paidAt.get(transferKey(from, to)) ?? null,
  });
  // The last write a night ever gets, days after the last entry. B83.
  push();
}

/**
 * The host's end-of-night count for one player. Overwrites: counting again is
 * normal.
 *
 * QUEUED AS WELL AS STORED, since this commit. `queueCount` was written when
 * the server half landed and called from nowhere, so a stack the host counted
 * lived on that one phone and reached no other device and no backup — and the
 * count is the single most consequential figure of the night, the one thing a
 * host cannot reconstruct from anything else if the phone is lost. Every other
 * kind of row was already going up; this was the hole in the middle of them.
 */
export async function setFinalCount(playerId: PlayerId, amount: Money): Promise<void> {
  if (night === null) throw new Error('No night is open.');
  refuseIfAway(night);
  /*
   * A SETTLED NIGHT IS NOT COUNTED AGAIN. Counting is a step of the close, and
   * the close is over: the result has been frozen and the room has been told
   * who owes whom. Recounting a stack now would leave the ledger saying one
   * thing and the frozen record another, with no screen able to say which is
   * the night. Home does not offer the route — settled nights are not in the
   * open-games list — and this is the same rule in the store, so a future
   * screen cannot reach around it. A figure that was genuinely wrong is a
   * correcting ENTRY, which is what the append-only ledger is for.
   */
  if (night.status === 'settled') {
    throw new Error('This night is settled. Correct it with a ledger entry rather than a recount.');
  }
  const db = await getDb();

  await db.runAsync(
    `INSERT INTO night_count (session_id, player_id, amount) VALUES (?, ?, ?)
     ON CONFLICT (session_id, player_id) DO UPDATE SET amount = excluded.amount`,
    night.sessionId,
    playerId,
    amount,
  );
  await queueCount(night.sessionId, playerId, amount);

  const finalCounts = new Map(night.finalCounts);
  finalCounts.set(playerId, amount);
  night = { ...night, finalCounts };
  emit();

  // Any confirmation of a shortfall is now about a total that no longer
  // exists. The engine would reject it as stale; withdrawing it here means the
  // host is asked again about the number they are actually looking at.
  if (night.acknowledgement !== undefined) await setAcknowledgement(null);

  // Counting records no ledger entry, so this is the first write of the evening
  // with nothing behind it to send it. B83.
  push();
}

/**
 * The host has looked at money that cannot be accounted for and said so.
 *
 * Stored with the night rather than held in a screen's state: it is part of
 * the record of what happened, it is what a player is entitled to see later,
 * and `settle()` will not run without it. Pass null to withdraw it — which is
 * what has to happen the moment a count changes, because an acknowledgement of
 * $150 is not an acknowledgement of $90.
 */
export async function setAcknowledgement(
  ack: DiscrepancyAcknowledgement | null,
): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const db = await getDb();
  await db.runAsync(
    `UPDATE night SET ack_json = ? WHERE session_id = ?`,
    ack === null ? null : JSON.stringify(ack),
    night.sessionId,
  );
  const { acknowledgement: _dropped, ...rest } = night;
  night = ack === null ? rest : { ...rest, acknowledgement: ack };
  emit();
}

/**
 * Add or replace a money rule.
 *
 * Rules are stored with the NIGHT, not with the group, and that is deliberate:
 * a night is settled with the rules it opened with, so a change made in
 * October cannot quietly restate what everyone agreed in September. When
 * groups exist, opening a session will copy the group's rules into it, and
 * this is what edits the copy.
 */
export async function saveRule(rule: MoneyRule): Promise<void> {
  if (night === null) throw new Error('No night is open.');
  refuseIfAway(night);
  const rules = night.rules.some((r) => r.id === rule.id)
    ? night.rules.map((r) => (r.id === rule.id ? rule : r))
    : [...night.rules, rule];
  await writeRules(rules);
}

export async function deleteRule(ruleId: string): Promise<void> {
  if (night === null) return;
  await writeRules(night.rules.filter((r) => r.id !== ruleId));
}

export async function toggleRule(ruleId: string, active: boolean): Promise<void> {
  if (night === null) return;
  await writeRules(night.rules.map((r) => (r.id === ruleId ? { ...r, active } : r)));
}

/**
 * What one person carries of one rule, decided by hand at the end of the night.
 *
 * THE COUNT IS THE COUNT; A SHARE IS A DECISION. Nothing here can move a chip
 * count or a gross result — those come off the table. What it moves is a
 * SHARE, and the engine takes it from there: the named person pays exactly
 * this, and on a rule with a fixed total to cover the difference is re-divided
 * between the people who have NOT been named, by the rule's own split. So a
 * host correcting Petr's bill share never leaves the bar short, and never
 * silently restates a figure somebody else already agreed to.
 *
 * Pass null to withdraw it and put that person back on the split.
 *
 * It is written onto TONIGHT's snapshot of the rule and never onto the club's,
 * for the same reason a sit-out is: it is an answer about one night, and next
 * week's game must open from the rule the group actually has.
 */
export async function setManualCharge(
  ruleId: string,
  playerId: PlayerId,
  amount: Money | null,
): Promise<void> {
  if (night === null) return;
  await writeRules(
    night.rules.map((r) => {
      if (r.id !== ruleId) return r;
      const rest = (r.manualCharges ?? []).filter((m) => m.playerId !== playerId);
      const next = amount === null ? rest : [...rest, { playerId, amount }];
      // Dropped entirely when empty rather than left as [], so a rule nobody
      // has touched is byte-identical to the one the night opened with.
      const { manualCharges: _cleared, ...bare } = r;
      return next.length === 0 ? bare : { ...bare, manualCharges: next };
    }),
  );
}

/** Put everybody on this rule back on its split. */
export async function clearManualCharges(ruleId: string): Promise<void> {
  if (night === null) return;
  await writeRules(
    night.rules.map((r) => {
      if (r.id !== ruleId) return r;
      const { manualCharges: _cleared, ...bare } = r;
      return bare;
    }),
  );
}

/**
 * How coarsely TONIGHT settles.
 *
 * A night is settled with what it opened with, so this changes tonight and
 * nothing else — the club's own default is set in Settings and reaches the
 * next night. It is stored on the session row beside the rules, which is what
 * carries it into the frozen record when the night closes.
 */
export async function setNightRounding(mode: RoundingMode | null): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const db = await getDb();
  await db.runAsync(
    `UPDATE night SET rounding_mode = ? WHERE session_id = ?`,
    mode,
    night.sessionId,
  );
  night = { ...night, roundingMode: mode };
  emit();
  await queueTonight();
}

/**
 * The night's rules, written down and SENT.
 *
 * Every edit on the money-rules screens ends here — a rule saved, deleted,
 * switched off, a share typed by hand — and until this queued anything, all of
 * them stopped at the phone. `queueRule` had existed since the server half
 * landed and only one thing ever called it: a night OPENING. So the rules the
 * server held were whatever the night was born with, for ever, and
 * `syncRows.ts` said in as many words why that is wrong — *"a rule is the one
 * thing here a host edits, and an edit that never reached the server would
 * leave the group's rules describing last month"* — beside a builder nothing
 * reached with an edit.
 *
 * IT SENDS THE DIFFERENCE, not the list. A rule that did not change queues
 * nothing, so opening the deductions screen and closing it again costs no
 * operations at all; a rule that is gone queues a delete under the id its own
 * upsert was using, which is what stops a rule added and dropped in one evening
 * from ever reaching the server.
 *
 * WHAT DOES NOT GO IS A HAND-TYPED SHARE. `manualCharges` is an answer about
 * ONE night and `money_rule` belongs to the BOOK, so it has no column and must
 * not have one — it reaches the server inside `settlement.rules_snapshot` at
 * close, the same route an exemption takes. See `0013_night_rounding.sql`.
 */
async function writeRules(rules: MoneyRule[]): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const ordered = [...rules].sort((a, b) => a.sortOrder - b.sortOrder);
  const { sessionId, groupName, rules: before } = night;

  const db = await getDb();
  await db.runAsync(
    `UPDATE night SET rules_json = ? WHERE session_id = ?`,
    JSON.stringify(ordered),
    sessionId,
  );
  night = { ...night, rules: ordered };
  emit();

  await queueRuleChanges(sessionId, groupName, before, ordered);

  /*
   * AND THE NIGHT'S OWN COPY — B155, `0039_night_rules.sql`. `money_rule` is
   * the book's list and takes neither a rule whose id is not a uuid (the two
   * every group starts with) nor an exemption nor a hand-typed share. Until
   * this line, a rule changed mid-game existed on this phone alone until the
   * close, and a phone the night was passed to played on without it.
   */
  await queueTonight();
}

/** What changed between two lists of rules, as operations. */
async function queueRuleChanges(
  scopeId: string,
  groupName: string,
  before: readonly MoneyRule[],
  after: readonly MoneyRule[],
): Promise<void> {
  const was = new Map(before.map((r) => [r.id, r]));

  for (const rule of after) {
    const previous = was.get(rule.id);
    // Compared as values, so the screens may write the list back as often as
    // they like: only a rule that actually moved costs an operation.
    if (previous !== undefined && sameRule(previous, rule)) continue;
    await queueRule(scopeId, groupName, rule);
  }

  const kept = new Set(after.map((r) => r.id));
  for (const rule of before) {
    if (!kept.has(rule.id)) await queueRuleDelete(scopeId, groupName, rule.id);
  }
}

/**
 * Two rules the server would store identically.
 *
 * `manualCharges` is deliberately not compared: it has no column, so a night
 * where somebody's share was typed by hand must not queue a rule edit that
 * would say nothing.
 */
function sameRule(a: MoneyRule, b: MoneyRule): boolean {
  const bare = ({ manualCharges: _dropped, ...rest }: MoneyRule): unknown => rest;
  return JSON.stringify(bare(a)) === JSON.stringify(bare(b));
}

/** A blank rule, ready to be filled in. */
export function draftRule(destination: MoneyRule['destination'], sortOrder: number): MoneyRule {
  return {
    id: randomUUID(),
    name: destination === 'kitty' ? 'Group piggy bank' : destination === 'bill' ? 'Food & drinks' : 'Host fee',
    active: true,
    amountKind: destination === 'bill' ? 'fixed' : 'percent',
    amount: (destination === 'bill' ? 0 : 10) as Money,
    basis: 'gross',
    charge: 'winners_only',
    destination,
    // S62: by size of win, not evenly between the winners. `by_percent` is the
    // stored name for it — see `splitSentence()` in core for why the value and
    // the label are allowed to differ.
    split: 'by_percent',
    collectorPlayerId: '',
    sortOrder,
  };
}

/**
 * Open a night for a club. S64, S65.
 *
 * A NIGHT COPIES, IT DOES NOT REFERENCE. Every rule the club carries is
 * snapshotted onto the session here, at birth, and from this moment the night
 * owns them: a later change to the club cannot alter what is running in the
 * kitchen, and can never alter what has been settled.
 *
 * Starting a game is therefore adding players and their first buy-ins, which
 * is all this takes — the rules arrived by inheritance and want no form.
 */
export async function startNight(input: {
  clubId: string;
  groupName: string;
  /** What to call this table. Empty means the first one, which is "Tonight". */
  tableName?: string;
  /**
   * What a seat costs here. Recorded on the night because home states it on a
   * card the moment a club has two tables — the whole reason the figure is on
   * the card is that it now differs between them.
   */
  buyIn?: Money;
  /**
   * What the table plays at, already in words — "$5 / $5", or with the
   * straddle after it.
   *
   * A STRING, AND DELIBERATELY. The blinds are the one setting on a night that
   * nothing computes with: no clock, no schedule, no figure in the settlement
   * reads them. What they are for is being stated — on the night, and to a
   * watcher, whose `session.stakes` column upstream is text and has always
   * been. Formatting needs the club's currency symbol, which lives in
   * `clubStore`; resolving it in the caller keeps this file from reaching
   * across into another store's tables, exactly as `nameOfCollector` does.
   */
  stakes?: string;
  rules: readonly MoneyRule[];
  /**
   * How coarsely the group settles, copied onto the night at birth like the
   * rules. Omitted — a caller written before the setting existed — is whole
   * dollars, which is what every night so far has run at.
   */
  roundingMode?: RoundingMode | null;
  seats: ReadonlyArray<{ playerId: PlayerId; name: string; buyIn: Money }>;
  meId?: PlayerId;
  /**
   * When the game began. Defaults to now, which since 29 August is what every
   * night gets: O1 used to carry an editable *Start time* row and no longer
   * does — the stamp is taken when the table is opened, because that is the
   * moment somebody is standing at the table pressing the button.
   *
   * The parameter stays for a caller that knows better than the clock — a
   * night restored from the server carries its own — and because the figure is
   * not cosmetic: the elapsed clock and every entry's stamp read from it.
   */
  startedAt?: Date;
  /**
   * What to call a rule's collector who is not playing tonight. The roster
   * lives in `clubStore`, so the caller resolves the name rather than this
   * reaching across into another store's tables.
   */
  nameOfCollector?: (id: PlayerId) => string | undefined;
  /**
   * The host's book, when this phone opens a game in a group another account
   * hosts — B154, `can_open_games`. The night is held `here` against that book
   * before anything is queued, so every write resolves to the host's group
   * rather than looking for one this account hosts (and refusing, B140).
   */
  inBook?: { id: string; groupName: string };
}): Promise<void> {
  const db = await getDb();
  const sessionId = randomUUID();
  const startedAt = input.startedAt ?? new Date();

  // The demo is over the moment there is a real game. Leaving it in place put
  // two "open" nights on the phone at once, and the sample — being older — is
  // the one the home screen kept offering.
  const seeded = await db.getAllAsync<{ session_id: string }>(
    `SELECT session_id FROM night WHERE seed_version IS NOT NULL`,
  );
  for (const s of seeded) await forgetNight(s.session_id);

  /*
   * A CLUB CAN RUN TWO TABLES, so this adds a night rather than replacing one.
   *
   * What it has to do first is settle the names. While one game is running it
   * is called "Tonight", which is a time and not a name — the moment a second
   * one opens, the two cards on home are told apart by nothing else, and
   * "Tonight" cannot mean this table when the other one is also tonight. So
   * any table still carrying the default becomes the main one, which is what
   * it is: the table that was already going.
   */
  const others = await db.getAllAsync<{ session_id: string; table_name: string | null }>(
    `SELECT session_id, table_name FROM night
      WHERE status != 'settled' AND seed_version IS NULL`,
  );
  const taken = others.map((o) => o.table_name ?? FIRST_TABLE);
  for (const other of others) {
    const wanted = renamedForSecondTable(other.table_name ?? FIRST_TABLE);
    if (wanted === null) continue;
    // More than one table can be carrying the default — a phone that has been
    // opening nights since before tables had names has a row of them — and
    // renaming them all to the same thing swaps one indistinguishable pair for
    // another.
    const renamed = uniqueTableName(wanted, taken);
    taken.push(renamed);
    await db.runAsync(
      `UPDATE night SET table_name = ? WHERE session_id = ?`,
      renamed,
      other.session_id,
    );
    if (night?.sessionId === other.session_id) night = { ...night, tableName: renamed };
    // The night being renamed is already on the server, under a name that is
    // about to stop being true. Two nights called "Tonight" in one book is the
    // same confusion on a second phone as on this one.
    await queueSessionPatch({ sessionId: other.session_id, tableName: renamed });
  }

  const tableName =
    others.length === 0
      ? FIRST_TABLE
      : uniqueTableName((input.tableName ?? '').trim() || FIRST_TABLE, taken);

  await db.runAsync(
    `INSERT INTO night
       (session_id, group_name, table_name, started_at, status, rules_json, me_id, default_buyin,
        stakes, rounding_mode)
     VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
    sessionId,
    input.groupName,
    tableName,
    startedAt.toISOString(),
    JSON.stringify(input.rules),
    input.meId ?? null,
    input.buyIn ?? null,
    input.stakes ?? null,
    input.roundingMode ?? null,
  );

  for (const seat of input.seats) {
    await db.runAsync(
      `INSERT INTO night_player (session_id, id, name, at_table) VALUES (?, ?, ?, 1)`,
      sessionId,
      seat.playerId,
      seat.name,
    );
  }

  /*
   * THE PEOPLE WHO HOLD MONEY BUT DO NOT PLAY.
   *
   * A rule names one person who physically holds what it takes — the piggy bank's
   * treasurer, whoever collects a host fee — and `12-the-group.md` is explicit
   * that they need not be playing. The sample night says the same thing in its
   * own data: Radka is `atTable: false`, holds the piggy bank, never sits down.
   *
   * Only the seats were being written, so the moment a host started a real
   * game the inherited piggy bank rule named somebody who was not in the night at
   * all, and `settle()` refused it: "names a collector who is not in the player
   * list". That refusal is correct — money cannot go to a person the night has
   * never heard of — and it arrived at the END of the evening, as an
   * unexplained loop between counting up and the deductions screen, with the
   * night unclosable and no way back.
   *
   * So a collector who is not seated joins the night as a participant who is
   * not at the table: counted by nothing, charged nothing, and able to receive
   * what the rule collects. They never appear on Tonight, which lists only
   * people who have played.
   */
  const seated = new Set(input.seats.map((s) => s.playerId));
  const collectors = new Map<PlayerId, string>();
  for (const rule of input.rules) {
    if (!rule.active) continue;
    const id = rule.collectorPlayerId;
    if (id === '' || seated.has(id) || collectors.has(id)) continue;
    collectors.set(id, input.nameOfCollector?.(id) ?? 'The group');
  }

  for (const [id, name] of collectors) {
    await db.runAsync(
      `INSERT INTO night_player (session_id, id, name, at_table) VALUES (?, ?, ?, 0)`,
      sessionId,
      id,
      name,
    );
  }

  const players = [
    ...input.seats.map((s) => ({ id: s.playerId, name: s.name, atTable: true })),
    ...[...collectors].map(([id, name]) => ({ id, name, atTable: false })),
  ];

  /** What the table bought in for, where the night itself was not told. */
  const biggest = input.seats.reduce<number | undefined>(
    (max, s) => (s.buyIn > 0 && (max === undefined || s.buyIn > max) ? s.buyIn : max),
    undefined,
  );

  /*
   * THE NIGHT'S EXISTENCE, QUEUED BEFORE ITS MONEY.
   *
   * The book, the session, everybody in it, their seats and the rules it opened
   * with — all of it ahead of the first buy-in in the same one queue, because
   * that is the order the server's foreign keys require. `sync.ts` has been
   * able to send this since the server half landed and nothing ever called it,
   * so a host signed in recorded entries that reached a server with no session
   * to put them in: the insert was refused, the queue halted at it, and every
   * night behind it stayed on the phone for ever.
   */
  if (input.inBook !== undefined) await setHold(sessionId, 'here', input.inBook);
  await queueSessionOpen({
    sessionId,
    groupName: input.groupName,
    startedAt: startedAt.toISOString(),
    // NEVER ZERO: `session.default_buyin` is checked greater than zero, and a
    // night opened without one — the buy-in is optional here and nullable in
    // the local column — would be refused and halt the queue at the head. What
    // the table actually bought in for is the honest answer when nobody said.
    defaultBuyIn: input.buyIn ?? biggest ?? money(500),
    ...(input.stakes === undefined ? {} : { stakes: input.stakes }),
    players,
    rules: input.rules,
    // Sent as well as stored. `sync.ts` has carried this since the server half
    // landed and this — its only caller — was not passing it, so every night a
    // signed-in host opened reached the server saying it settled in whole
    // dollars whatever the group had actually set.
    roundingMode: input.roundingMode ?? null,
    // Which table this is. The group's name cannot tell two of them apart, and
    // a pulled night with no name of its own comes back called "Tonight" —
    // including the one that is not.
    tableName,
  });

  // Everything after this point is the ledger's own business, so the night is
  // loaded first and the buy-ins are appended through the same path every
  // other entry takes.
  const previous = night;
  night = {
    sessionId,
    groupName: input.groupName,
    tableName,
    startedAt: startedAt.toISOString(),
    status: 'open',
    players,
    entries: [],
    finalCounts: new Map(),
    paidAt: new Map(),
    rules: [...input.rules],
    roundingMode: input.roundingMode ?? null,
    ...(input.meId === undefined ? {} : { meId: input.meId }),
    // B154: recorded here, in a group another account hosts.
    ...(input.inBook === undefined ? {} : { hold: 'here' as Hold }),
    occurredAt: {},
    noteOf: {},
    seeded: false,
  };
  emit();

  try {
    for (const seat of input.seats) {
      if (seat.buyIn > 0) await buyIn(seat.playerId, seat.buyIn);
    }
  } catch (e) {
    night = previous;
    emit();
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Nights arriving FROM the server
// ---------------------------------------------------------------------------
// The other direction, and the half that makes claiming a place mean anything:
// somebody who has just taken their seat has an empty phone, and every screen
// in this app reads from these tables. So a pull writes into them and nothing
// else has to know it happened.
//
// NEVER OVERWRITES. A night this phone already holds is skipped whole — the
// device that recorded a night is the authority on it, and a pull that could
// restate a local ledger would be the one way this app loses money. The host
// pulling their own book therefore gets nothing back, which is correct.

export interface ImportedNight {
  sessionId: string;
  groupName: string;
  startedAt: string;
  endedAt: string | null;
  status: Night['status'];
  stakes: string | null;
  defaultBuyIn: number;
  rules: MoneyRule[];
  players: Array<{ id: string; name: string; atTable: boolean }>;
  entries: Array<LedgerEntry & { occurredAt: string; note: string | null }>;
  counts: Array<{ playerId: string; amount: number }>;
  acknowledgement?: DiscrepancyAcknowledgement;
  /** How coarsely it was settled. Absent is whole dollars. */
  roundingMode?: RoundingMode | null;
  /** What the table was called. Absent, and null, read as "Tonight". */
  tableName?: string | null;
  /** Who had handed over the money by the time this was read. */
  payments?: ReadonlyArray<{ from: string; to: string; paidAt: string }>;
  /**
   * WHICH OF THESE NAMES IS THE PERSON HOLDING THE PHONE, where it is known.
   *
   * ⚠ IT WAS NEVER WRITTEN, and that is B80. `me_id` is what makes a night
   * yours — it is the id every result screen looks up to say "You" and the one
   * `nightAsMine` reads to work out your figure — and it is stamped by
   * `CLAIM_LIVE_NIGHTS`, which by design touches nothing that is already
   * settled. A night arriving from the server is settled before it lands, so
   * every one of them landed with `me_id` NULL: the pull wrote the ledger, the
   * seats, the counts and the frozen settlement, and the reader whose history
   * it was could not be found in any of it.
   *
   * X2b promises somebody claiming a seat that their nights are already there.
   * They were; they had nobody's name on them.
   *
   * Absent where the phone does not know — a host pulling their own book, who
   * never claimed an invite. Those nights already carry the id they were
   * recorded with and are not touched.
   */
  meId?: PlayerId | null;
  /**
   * Whose rules `rules` are — B155. `night`: this night's own, off its
   * settlement or its session row. `book`: the server holds none for the night
   * and these are the group's standing list, which on a night opened by a build
   * before 0039 may well be empty. Absent reads as the night's own, which is
   * what a backup and a restore carry.
   */
  rulesFrom?: 'night' | 'book';
  /** The server's own settled figures for this night — B156, `settledElsewhere.ts`. */
  serverAnswer?: ServerAnswer;
}

/**
 * What a night read off the server settles at.
 *
 * Recomputed rather than carried down the wire, and that is safe for one reason
 * only: settlement is a pure, versioned function of these rows, so the same
 * inputs give the same result on any device. The rules are the night's own
 * snapshot, not what the group uses today. Throws what `settle()` throws.
 */
function settledFrom(n: ImportedNight): SettlementResult {
  return settle({
    players: n.players.map((p) => ({ id: p.id, name: p.name, atTable: p.atTable })),
    entries: n.entries,
    finalCounts: new Map(n.counts.map((c) => [c.playerId, c.amount as Money])),
    rules: n.rules,
    ...(n.roundingMode == null ? {} : { roundingMode: n.roundingMode }),
    ...(n.acknowledgement ? { acknowledgedDiscrepancy: n.acknowledgement } : {}),
  });
}

/** Whether somebody was at a night: a seat of their own, or money of their own. */
const playedIn = (n: ImportedNight, playerId: PlayerId): boolean =>
  n.players.some((p) => p.id === playerId && p.atTable) ||
  n.entries.some((e) => e.playerId === playerId || e.payerId === playerId);

/** How many nights this phone did not already have. */
export async function importNights(nights: readonly ImportedNight[]): Promise<number> {
  const db = await getDb();
  let added = 0;

  for (const n of nights) {
    const existing = await db.getFirstAsync<{ session_id: string }>(
      `SELECT session_id FROM night WHERE session_id = ?`,
      n.sessionId,
    );
    if (existing) continue;

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO night
           (session_id, group_name, started_at, status, rules_json, ack_json, stakes, default_buyin, ended_at,
            rounding_mode, table_name, me_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        n.sessionId,
        n.groupName,
        n.startedAt,
        n.status,
        JSON.stringify(n.rules),
        n.acknowledgement === undefined ? null : JSON.stringify(n.acknowledgement),
        n.stakes,
        n.defaultBuyIn,
        n.endedAt,
        n.roundingMode ?? null,
        n.tableName ?? null,
        /*
         * ONLY WHERE THIS READER WAS ACTUALLY AT THE NIGHT. `players` on an
         * imported night is the book's whole roster, seated according to this
         * session — so the test has to be the seat or an entry of their own,
         * not merely being in the group. A book holds games played before
         * somebody joined it, and stamping their id onto one of those would put
         * a night they were never at into their lifetime figures.
         */
        n.meId != null && playedIn(n, n.meId) ? n.meId : null,
      );

      // The people, too. A roster is what a group IS, and somebody reading
      // their own nights should see the names they played them against.
      for (const p of n.players) {
        await db.runAsync(
          `INSERT OR IGNORE INTO night_player (session_id, id, name, at_table) VALUES (?, ?, ?, ?)`,
          n.sessionId,
          p.id,
          p.name,
          p.atTable ? 1 : 0,
        );
      }

      for (const e of n.entries) {
        await db.runAsync(
          `INSERT OR IGNORE INTO night_entry
             (session_id, id, seq, type, player_id, payer_id, amount, corrects_entry_id,
              occurred_at, note, covered_by, spend_group)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          n.sessionId,
          e.id,
          e.seq,
          e.type,
          e.playerId ?? null,
          e.payerId ?? null,
          e.amount,
          e.correctsEntryId ?? null,
          e.occurredAt,
          e.note,
          e.coveredBy ?? null,
          e.spendGroup ?? null,
        );
      }

      for (const c of n.counts) {
        await db.runAsync(
          `INSERT OR IGNORE INTO night_count (session_id, player_id, amount) VALUES (?, ?, ?)`,
          n.sessionId,
          c.playerId,
          c.amount,
        );
      }

      // Who has already paid, so a member reading a night back is not shown a
      // row of empty ticks for money that changed hands last week.
      for (const p of n.payments ?? []) {
        await db.runAsync(
          `INSERT OR IGNORE INTO night_payment
             (session_id, from_player_id, to_player_id, paid_at)
           VALUES (?, ?, ?, ?)`,
          n.sessionId,
          p.from,
          p.to,
          p.paidAt,
        );
      }
    });

    added += 1;

    /*
     * Freeze what a settled night settled at.
     *
     * Recomputed here rather than carried down the wire, and that is safe for
     * one reason only: settlement is a pure, versioned function of the rows
     * above, so the same inputs give the same result on any device. The rules
     * came from the night's own snapshot, not from what the group uses today.
     *
     * A night that will not recompute is left without a frozen record instead
     * of blocking the import — the ledger is still there and still readable,
     * which is more than the alternative leaves.
     *
     * THROUGH `freeze`, NOT `JSON.stringify` — B52. `rounding.positions` is a
     * Map, a Map stringifies to `{}` with no error anywhere, and this row was
     * written that way from the day it existed. Nothing read it back, so the
     * loss was invisible; the moment `readNight` started reading it, every
     * imported night at a step of tens or coarser would have come back with no
     * step terms at all.
     */
    if (n.status === 'settled') {
      try {
        const result = settledFrom(n);
        await db.runAsync(
          `INSERT INTO night_settlement (session_id, computed_at, payload) VALUES (?, ?, ?)
             ON CONFLICT (session_id) DO NOTHING`,
          n.sessionId,
          n.endedAt ?? n.startedAt,
          JSON.stringify(freeze(result)),
        );
      } catch {
        // Left unfrozen on purpose. See above.
      }
    }
  }

  if (added > 0) await openNight();
  return added;
}

/**
 * REPLACE this phone's copy of a night with the server's — and only for a
 * handover. See `docs/storage-and-sync.md` § Passing the book.
 *
 * Everywhere else a pull never overwrites: the device that recorded a night is
 * the authority on it (`importNights` above). A handover is the one moment that
 * stops being true, because the authority has just MOVED — to this phone, when
 * it redeems a code or its host takes a night back, or away from it, when the
 * code it issued is taken. In all three the server holds the night as its
 * writer last left it, and the copy here is out of date by definition.
 *
 * WHAT IS THROWN AWAY. The rows, and anything queued for this night: a queue
 * describing a copy that no longer exists is the B56 fault again, and a phone
 * only ever gets here when its own queue for the night was empty (the pass
 * sheet will not issue a code until it is) or when the server has stopped
 * accepting it (the night was taken back).
 *
 * `here` also carries the numbering on: the next entry this phone makes follows
 * the highest one on the server, whoever wrote it.
 */
export async function replaceNight(
  n: ImportedNight,
  hold: Hold,
  bookId: string,
  options: { show?: boolean } = {},
): Promise<void> {
  const db = await getDb();
  const showing = night?.sessionId ?? null;
  const before = await db.getFirstAsync<{ me_id: string | null; rules_json: string | null }>(
    `SELECT me_id, rules_json FROM night WHERE session_id = ?`,
    n.sessionId,
  );

  /*
   * THE RULES THIS PHONE HELD FOR THE NIGHT OUTLIVE A SERVER THAT HAS NONE —
   * B155. Where the server carries the night's own rules (its settlement, or
   * `session.rules` since 0039) they are the answer, exactly as every other
   * row here is. Where it does not — a night opened or passed by a build from
   * before 0039 — what came down is the book's standing list, which is not
   * about this night and is usually empty, and replacing the phone's rules with
   * it is how a host who took a night back would have closed it with no
   * deductions. The phone that opened the night is then the only place its
   * rules exist, and they stay.
   */
  const held = n.rulesFrom === 'book' ? (safeJson(before?.rules_json ?? '') as MoneyRule[] | null) : null;
  const incoming: ImportedNight =
    Array.isArray(held) && held.length > 0 ? { ...n, rules: held, rulesFrom: 'night' } : n;

  /*
   * NOTHING QUEUED IS THROWN AWAY — 0017. Whatever this phone still had for the
   * night is handed in (`handIn` in `sync.ts`) before a copy is replaced, and
   * this refuses to run if that has not happened. Replacing over a queue would
   * be the one way a handover could lose something somebody recorded.
   */
  const unsent = await outbox.countFor(n.sessionId);
  if (unsent > 0) {
    throw new Error(`${unsent} changes on this phone for this night have not reached the server.`);
  }
  await db.withTransactionAsync(async () => {
    for (const table of [
      'night_count',
      'night_entry',
      'night_payment',
      'night_player',
      'night_settlement',
    ]) {
      await db.runAsync(`DELETE FROM ${table} WHERE session_id = ?`, n.sessionId);
    }
    await db.runAsync(`DELETE FROM night WHERE session_id = ?`, n.sessionId);
  });

  await setHold(n.sessionId, hold, { id: bookId, groupName: n.groupName });
  /* Whoever this phone said it was at this night, it still is — a host's own
     seat is known to the phone that recorded it and to nothing on the server. */
  await importNights([{ ...incoming, meId: before?.me_id ?? n.meId ?? null }]);

  if (hold === 'here') {
    const highest = n.entries.reduce((max, e) => Math.max(max, e.seq), 0);
    await outbox.syncHighWater(n.sessionId, highest);
  }

  /* `importNights` reopens whichever night the phone opens on. Put back the one
     the reader was looking at, unless the caller is taking them to this one. */
  const target = options.show === true ? n.sessionId : showing;
  if (target !== null) await openNightById(target);
  await refreshOpenGames();
}

/** How many real nights this phone has open — what an automatic pull waits on. */
export async function readOpenCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT count(*) AS n FROM night WHERE status != 'settled' AND seed_version IS NULL`,
  );
  return row?.n ?? 0;
}

/** A night's status on this phone, or null if the phone does not hold it. */
export async function localStatusOf(sessionId: string): Promise<Night['status'] | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ status: Night['status'] }>(
    `SELECT status FROM night WHERE session_id = ?`,
    sessionId,
  );
  return row?.status ?? null;
}

/**
 * REPLACE this phone's unsettled copy of a night with the server's SETTLED one
 * — B140, and only for the nights `serverCopies.ts` names.
 *
 * The other exception to "a pull never overwrites", beside `replaceNight`. The
 * night was closed on the server from this phone's own backup, so the copy here
 * is the same night minus its close, and what is queued for it is the same rows
 * the server already holds. Both go, and the server's copy comes in its place.
 *
 * Whose seat is "you" comes from the server's claim, not the old copy: on the
 * phone this was written for, the old copy's `me_id` is the seed's host id
 * (B132), which names nobody at this night.
 */
export async function takeServerCopy(n: ImportedNight): Promise<void> {
  if (n.status !== 'settled') throw new Error('Only a settled night replaces a copy.');
  const showing = night?.sessionId ?? null;
  await forgetNight(n.sessionId);
  await importNights([n]);
  if (showing !== null && showing !== n.sessionId) await openNightById(showing);
  await refreshOpenGames();
}

/**
 * REPLACE this phone's SETTLED copy of a night with the server's, where the
 * server's settlement is no longer the one this phone froze — B156.
 *
 * The third exception to "a pull never overwrites", and the narrowest. Every
 * one of these has to hold, or the night is left exactly as it is:
 *
 *   · settled there AND settled here — an unsettled copy is `checkHolds`' and
 *     `takeServerCopy`'s business, not this;
 *   · the server's stored figures differ from this phone's (`sameAnswer`) —
 *     answer against answer, so nothing is restated by a newer engine;
 *   · nothing is queued for the night — a phone still sending its own close is
 *     the authority until that lands;
 *   · the server's own rows reproduce the server's own figures here — or
 *     replacing would change the copy without making it agree, on every pull.
 *
 * Who "you" are at the night, and whether it is held, are this phone's and
 * stay: `night_hold` is not touched, and the seat is the server's claim where
 * it has one and the old copy's where it does not.
 *
 * Returns how many were replaced.
 */
export async function takeChangedSettlements(nights: readonly ImportedNight[]): Promise<number> {
  const db = await getDb();
  let taken = 0;

  for (const n of nights) {
    if (n.status !== 'settled' || n.serverAnswer === undefined) continue;

    const row = await db.getFirstAsync<NightRow>(
      `SELECT * FROM night WHERE session_id = ? AND status = 'settled' AND seed_version IS NULL`,
      n.sessionId,
    );
    if (row === null) continue;

    let here: SettlementResult;
    try {
      here = settlementOf(await readNight(row));
    } catch {
      continue;
    }
    if (sameAnswer(here, n.serverAnswer)) continue;
    if ((await outbox.countFor(n.sessionId)) > 0) continue;

    try {
      if (!sameAnswer(settledFrom(n), n.serverAnswer)) continue;
    } catch {
      continue;
    }

    const showing = night?.sessionId ?? null;
    await forgetNight(n.sessionId);
    await importNights([{ ...n, meId: n.meId ?? row.me_id ?? null }]);
    if (showing !== null) await openNightById(showing);
    taken += 1;
  }

  if (taken > 0) await refreshOpenGames();
  return taken;
}

/**
 * Re-record one change another phone handed in (0017), on the night this phone
 * is holding. Returns whether it went in.
 *
 * THROUGH THE SAME CALLS A TAP MAKES, so it lands in this phone's numbering,
 * goes up through this phone's queue, and is refused by exactly what would
 * refuse the tap — a settled night, a count on a night still being played.
 * Only the four kinds that are a night's facts are carried: a guest, a seat,
 * money, a count. Settings — rules, rounding, ticks — are the phone recording
 * the night's to set, and are left out for a person to redo if they meant it.
 */
export async function applyLateChange(
  kind: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  if (night === null || night.status === 'settled') return false;
  const current = night;

  switch (kind) {
    case 'player.upsert': {
      const p = payload.player as { id: string; name: string } | undefined;
      if (p === undefined) return false;
      await addPlayer(p.name, p.id);
      return true;
    }
    case 'seat.upsert': {
      const id = payload.playerId as string | undefined;
      if (id === undefined || !current.players.some((p) => p.id === id)) return false;
      await seat(id);
      return true;
    }
    case 'entry.append': {
      const e = payload as unknown as LedgerEntry & { occurredAt?: string; note?: string };
      if (current.entries.some((x) => x.id === e.id)) return true;
      if (e.playerId != null && current.players.some((p) => p.id === e.playerId)) {
        await seat(e.playerId);
      }
      await append(
        {
          type: e.type,
          playerId: e.playerId ?? null,
          payerId: e.payerId ?? null,
          amount: e.amount,
          correctsEntryId: e.correctsEntryId ?? null,
          ...(e.coveredBy == null ? {} : { coveredBy: e.coveredBy }),
          ...(e.spendGroup == null ? {} : { spendGroup: e.spendGroup }),
        },
        e.occurredAt === undefined ? new Date() : new Date(e.occurredAt),
        e.note,
        e.id,
      );
      return true;
    }
    case 'count.upsert': {
      const id = payload.playerId as string | undefined;
      const amount = payload.amount as number | undefined;
      if (id === undefined || amount === undefined || current.status !== 'counting') return false;
      await setFinalCount(id, amount as Money);
      return true;
    }
    default:
      return false;
  }
}

/** Which kinds of change `applyLateChange` can carry. The review sheet asks. */
export const carriesLate = (kind: string): boolean =>
  kind === 'player.upsert' ||
  kind === 'seat.upsert' ||
  kind === 'entry.append' ||
  kind === 'count.upsert';

/**
 * Mark where a night is without touching its rows — a code going out, or the
 * pass sheet learning it was taken before the server copy has been read.
 */
export async function markHold(sessionId: string, hold: Hold): Promise<void> {
  await setHold(sessionId, hold);
  if (night?.sessionId === sessionId) {
    night = { ...night, hold };
    emit();
  }
  await refreshOpenGames();
}

export async function setStatus(status: Night['status']): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const db = await getDb();

  /*
   * COUNTING IS WHEN THE GAME STOPPED. Home says "ended 23:52" on a night that
   * is holding money, and until now nothing wrote that moment down: the row
   * had a started_at and the app inferred the rest. A host settling up the
   * next morning needs the time the cards stopped, not the time they looked.
   * Stamped once — a night that goes back to counting keeps the first answer.
   */
  const endedAt = status === 'counting' ? (night.endedAt ?? new Date().toISOString()) : night.endedAt;

  await db.runAsync(
    `UPDATE night SET status = ?, ended_at = ? WHERE session_id = ?`,
    status,
    endedAt ?? null,
    night.sessionId,
  );
  night = { ...night, status, ...(endedAt === undefined ? {} : { endedAt }) };
  emit();
  await queueTonight();
  push();
}

/**
 * When the cards stopped, typed by hand — B87.
 *
 * WHY A HOST HAS TO BE ABLE TO TYPE THIS. `setStatus` above stamps the moment
 * counting begins and calls it the honest answer, which it is for a night that
 * is counted and closed on the spot. The night this is for is the other one:
 * the totals do not add up, nobody is going to resolve it at 3am, and it is
 * finished the next day. The stamp is then whenever the host got round to it,
 * and that figure is what dates the night on the home card, in Sessions and in
 * the book.
 *
 * TWO NIGHTS REACH THIS AND THEY GO TO THE SERVER DIFFERENTLY.
 *
 * A night still open or counting sends NOTHING from here, for the reason
 * `queueTonight` gives below: the server checks
 * `(status = 'settled') = (ended_at is not null)` and would refuse the row,
 * halting the queue in front of every night behind it. It does not need to
 * send anything — `closeNight` reads `night.endedAt` and carries it up with the
 * settlement, which is the path an end time has always taken.
 *
 * A SETTLED NIGHT IS THE CORRECTION, and it is the only thing in this app that
 * changes a closed record. It is allowed because it is not a figure: nothing
 * recomputes from an end time, the frozen settlement beside it is untouched,
 * and the server's own guard is on the `settlement` table rather than this
 * column. `session.ended` is the one operation that may carry it, and only
 * because a settled night is exactly the condition the constraint wants.
 *
 * NO NULL. Clearing the end time of a settled night is refused by that same
 * constraint, so the sheet does not offer it and this does not take it.
 */
export async function setEndedAt(endedAt: string): Promise<void> {
  if (night === null) return;
  refuseIfAway(night);
  const db = await getDb();

  await db.runAsync(
    `UPDATE night SET ended_at = ? WHERE session_id = ?`,
    endedAt,
    night.sessionId,
  );
  night = { ...night, endedAt };
  emit();

  /* The screen has it before the network is touched, which is the rule for
     every write in this file. */
  if (night.status === 'settled') {
    await queueSessionEnded({ sessionId: night.sessionId, endedAt });
    push();
  }
}

/**
 * The three columns a night can change after it opened, as they now stand.
 *
 * SENT WHOLE RATHER THAN ONE FIELD AT A TIME, because the queue holds one
 * operation per night and each one takes the last one's place in the line: a
 * payload carrying only what just changed would drop whatever the previous
 * payload was carrying.
 *
 * `ended_at` is not among them and cannot be. The server checks that a night
 * has one exactly when it is settled, so stamping the moment the cards stopped
 * onto a night that is still counting is a refused row — and a refused row at
 * the head of the queue is every night behind it going nowhere. The time a
 * night ended goes up with the close, where the status moves with it.
 *
 * A SETTLED NIGHT SENDS NOTHING FROM HERE. Its status, its ending and its
 * result are one operation written by `closeNight`, in an order that cannot
 * produce a night marked finished with nothing behind it.
 */
async function queueTonight(): Promise<void> {
  if (night === null || night.status === 'settled') return;
  await queueSessionPatch({
    sessionId: night.sessionId,
    status: night.status,
    tableName: night.tableName,
    roundingMode: night.roundingMode ?? null,
    // B155: the whole list, every time — this op replaces the one before it in
    // the queue, so a patch without the rules would un-say them.
    rules: night.rules,
  });
}

/**
 * Close the night: settle it, check it, freeze it, and send it.
 *
 * THE ONE MOMENT THE RECORD IS FIXED, and until this commit it was a status
 * flag and nothing else — `setStatus('settled')`, one column, no result stored,
 * no check run, nothing sent. Three things that had been built and were
 * unreachable now happen here, and `closing.ts` decides all of them so they can
 * be tested without a database:
 *
 *   1. `verifyNight()` re-derives every identity from the raw ledger. Its
 *      verdict is stored whether it passes or fails — a failure that is not
 *      written down is a bug report nobody can file.
 *   2. The result is FROZEN. A settled night is never re-derived again, by a
 *      newer engine or by anything else. The group's settings are the defaults
 *      its next game opens with; they do not revise a game already played.
 *   3. The whole record goes to the outbox — the settlement, its snapshot and
 *      the verdict — so `npm run audit` has something to audit and the night
 *      survives the phone.
 *
 * ORDER MATTERS AND IT IS DELIBERATE. Settling comes first and may throw: an
 * unbalanced count with no acknowledgement is refused by the engine, and that
 * refusal is the close gate. Nothing is written and the night stays open. Then
 * the frozen record, then the queue, and the status LAST — a night marked
 * settled with no result behind it is a lie, and this is the order that cannot
 * produce one.
 *
 * Returns the verdict so the caller can say something if it failed. Throws what
 * `settle()` throws; the screen already draws *Out of balance* off the back of
 * the same refusal.
 */
export async function closeNight(): Promise<StoredVerification> {
  if (night === null) throw new Error('No night is open.');
  refuseIfAway(night);

  /*
   * CLOSING TWICE IS NOT CLOSING AGAIN. A night that already has a frozen
   * record keeps it: re-running the engine over the same rows would overwrite
   * what the room was actually given with whatever this build computes, which
   * is the exact thing freezing exists to prevent. The server refuses it too —
   * `settlement_frozen_guard`, migration 0002 — so this is the phone agreeing
   * with the database rather than a second opinion about it.
   */
  if (night.status === 'settled' && night.verification !== undefined) {
    return night.verification;
  }

  const at = new Date().toISOString();
  const closed = closeOf(night, settlementInput(night), at);

  const db = await getDb();
  const endedAt = night.endedAt ?? at;

  await db.runAsync(
    `INSERT INTO night_settlement (session_id, computed_at, payload, verification)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (session_id) DO UPDATE SET
       computed_at  = excluded.computed_at,
       payload      = excluded.payload,
       verification = excluded.verification`,
    night.sessionId,
    at,
    JSON.stringify(closed.frozen),
    JSON.stringify(closed.verification),
  );

  await queueClose(closed.payload);

  await db.runAsync(
    `UPDATE night SET status = 'settled', ended_at = ? WHERE session_id = ?`,
    endedAt,
    night.sessionId,
  );

  night = {
    ...night,
    status: 'settled',
    endedAt,
    settlement: closed.result,
    verification: closed.verification,
  };
  emit();

  /*
   * AND SEND IT — B83. The frozen settlement is the one artefact of the evening
   * that cannot be reconstructed from anywhere else, and until this line it was
   * queued at the exact moment nothing in the app would push. It is after
   * `emit()` on purpose: the screen has the closed night before the network is
   * touched, which is the rule for every write in this file.
   */
  push();

  return closed.verification;
}

/**
 * Where everyone stands, as one answer.
 *
 * Every screen was asking this its own way — "at the table" meant a flag on
 * the player in one place, a positive buy-in in another, and money not yet
 * cashed out in a third. They disagree in exactly the cases that matter:
 *
 *   BUSTING OUT. A player who loses their stack cashes out for ZERO. Reading
 *   "has cashed out" as "cashed out more than nothing" leaves them sitting at
 *   a table they walked away from, and the close flow then waits forever for
 *   a count of chips they do not have.
 *
 *   COMING BACK. Somebody who busts and buys in again is normal, and by then
 *   they have both a cash-out and a later buy-in. Whether they are at the
 *   table is decided by WHICH CAME LAST, not by whether either exists.
 */
export interface Standing {
  id: PlayerId;
  name: string;
  /** Everything they have put on the table tonight. */
  boughtIn: Money;
  /** Everything they have taken off it, across every time they left. */
  cashedOut: Money;
  /** Do they have chips in front of them right now? */
  atTable: boolean;
  /** Have they played at all tonight, or are they only on the roster? */
  played: boolean;
  /** How many times they have gone back to the table for more. */
  rebuys: number;
  /** True once they have left and come back. */
  returned: boolean;
}

/**
 * When somebody left the table — the clock on their last cash-out.
 *
 * `05-active-vs-settled.md` puts the time at the head of the settled row's
 * sub-line on Tonight (`23:15 · in $500 · out $2,120`), and E2 has said
 * `cashed out 23:15` on its confirmed rows since it was built. Two screens
 * asking the same question of the same ledger, so it is asked once here —
 * count-up.tsx had a private copy of exactly this and Tonight was about to
 * grow a second one.
 *
 * THE LAST ONE, not the first: somebody who cashed out, bought back in and
 * cashed out again left at the second time. `seq` rather than the clock,
 * because the ledger's order is the ledger's and a phone's clock can go
 * backwards.
 */
export function cashedOutAt(night: Night, playerId: PlayerId): string | undefined {
  const out = [...night.entries]
    .filter((e) => e.type === 'cashout' && e.playerId === playerId)
    .sort((a, b) => b.seq - a.seq)[0];
  return out === undefined ? undefined : night.occurredAt[out.id];
}

export function standingsOf(night: Night, ledger: ResolvedLedger): Standing[] {
  /*
   * WHO IS AT THE TABLE IS THE ENGINE'S ANSWER NOW — B85. This function had its
   * own `lastBuy > lastOut`, `balanceCheck` took the answer as an argument, and
   * `reconcile` did not ask at all; the three drifted and a counted stack was
   * added twice. `seatedIn` is the one implementation, and passing its answer
   * into `balanceCheck` is what keeps the block and the close gate reading the
   * same night.
   */
  const seated = seatedIn(ledger);

  return night.players
    .map((p) => {
      const mine = ledger.entries.filter((e) => !e.voided && e.playerId === p.id);
      const buys = mine.filter((e) => e.type === 'buyin' || e.type === 'rebuy');
      const outs = mine.filter((e) => e.type === 'cashout');

      return {
        id: p.id,
        name: p.name,
        boughtIn: (ledger.boughtInByPlayer.get(p.id) ?? 0) as Money,
        cashedOut: (ledger.cashedOutByPlayer.get(p.id) ?? 0) as Money,
        atTable: seated.has(p.id),
        played: buys.length > 0,
        rebuys: Math.max(0, buys.length - 1),
        returned: outs.length > 0 && seated.has(p.id),
      };
    })
    .filter((s) => s.played || night.players.find((p) => p.id === s.id)?.atTable === true);
}

/** One person's standing, or undefined if they have not played. */
export function standingOf(
  night: Night,
  ledger: ResolvedLedger,
  playerId: PlayerId,
): Standing | undefined {
  return standingsOf(night, ledger).find((s) => s.id === playerId);
}

/**
 * How deep somebody is, in the words the design uses.
 *
 * "buy-in + 2 rebuys" rather than a number, because that is what the host says
 * out loud when they are asked.
 */
export function depthOf(ledger: ResolvedLedger, playerId: PlayerId): string {
  const mine = ledger.entries.filter((e) => !e.voided && e.playerId === playerId);
  const buys = mine.filter((e) => e.type === 'buyin' || e.type === 'rebuy');
  const outs = mine.filter((e) => e.type === 'cashout');

  const lastBuy = buys.length === 0 ? -1 : Math.max(...buys.map((e) => e.seq));
  const lastOut = outs.length === 0 ? -1 : Math.max(...outs.map((e) => e.seq));
  const rebuys = Math.max(0, buys.length - 1);

  if (buys.length === 0) return 'on the roster';

  if (lastOut > lastBuy) {
    const counted = ledger.cashedOutByPlayer.get(playerId) ?? 0;
    return counted === 0
      ? 'busted out'
      : `cashed out · counted ${counted.toLocaleString("en-US")}`;
  }

  const back = outs.length > 0 ? 'back in · ' : '';
  return rebuys === 0
    ? `${back}buy-in`
    : `${back}buy-in + ${rebuys} ${rebuys === 1 ? 'rebuy' : 'rebuys'}`;
}

/**
 * The most anyone can take off the table.
 *
 * You cannot cash out chips that are not there. This is the same figure the
 * close flow reconciles against, and catching an impossible count HERE — while
 * the player is still standing in the room — is worth far more than catching
 * it at 1am when everyone has gone home.
 */
export function chipsOnTable(ledger: ResolvedLedger): Money {
  return (ledger.totalBoughtIn - ledger.totalCashedOut) as Money;
}

/*
 * Both of these are pure reads over a resolved ledger, so they live in the
 * money core where they are tested, and are re-exported here because every
 * screen already reaches for the store.
 */
export { lastRebuyAmount, rebuyPrefill } from '@poker-club/core';
export { standardBuyIn as defaultBuyIn } from '@poker-club/core';
