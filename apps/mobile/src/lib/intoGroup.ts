import type { Money, MoneyRule, OutboxItem, PlayerId, SettlementInput } from '@poker-club/core';
import { closeOf, type ClosedNight } from './closing';
import type { ImportedNight } from './nightStore';
import { leavesThePhone } from './queueable';
import { sameName, type RosterPerson } from './rosterMerge';
import { timingOf } from './seatClock';
import type { CountPayload, EntryPayload, PaymentPayload, SeatPayload, SessionOpenPayload } from './syncRows';

/**
 * A NIGHT RECORDED ON SOMEBODY ELSE'S PHONE, MOVED INTO THE GROUP IT WAS FOR — B143.
 *
 * On 12 December a member opened the night on his own phone (B134). The server
 * refuses that night in the host's book — `session_host_insert` — and rightly:
 * nobody but the host writes a night into a group. So the night existed in one
 * place, his phone, and in the `poker-club.backup` he could copy out of it.
 * There was no way back in. It was put in by hand on 13 December
 * (`docs/incident-2026-12-12-night-on-a-members-phone.md`) and this is that hand
 * import, made into the app's own code so the next one is not a script.
 *
 * THE HOST DOES IT, ON THE HOST'S PHONE. The backup is pasted into the host's
 * Restore; this file decides what it becomes; the host's own queue sends it,
 * as the host, through the same row builders every night uses. Nothing new is
 * allowed on the server: every row the server accepts here it would accept
 * from a night the host had recorded, and every invariant it enforces on those
 * — the book's host, the entry shapes, the frozen settlement — it enforces on
 * this one.
 *
 * WHAT IS RE-KEYED, AND HOW. The member's phone has its own ids for people;
 * the group's book has the real ones. A person is the same person if the names
 * are the same name (`sameName`, the roster's own rule). Somebody who played
 * and is not in the book is added to it under a fresh id — never the phone's
 * id, which may already be a row in some other book. Somebody listed who never
 * played (a demo name, B141) is left out.
 *
 * WHAT IS KEPT. The session id and every entry id and seq, exactly. That is
 * what makes the import idempotent: if the member's phone ever does send its
 * copy, or the host restores the same backup twice, the rows collapse onto the
 * ones already there instead of becoming a second night.
 *
 * ONLY A NIGHT THAT IS OVER. A night still being played belongs to whoever is
 * recording it; moving a half-night would give the group two copies of the
 * same game, one of them going stale. A night in counting with every seat
 * counted is over — that is how the 12 December night arrived — and is settled
 * here with `closeOf`, the close every night goes through. One that does not
 * add up is refused by the engine, exactly as it would be at the table.
 *
 * Pure: no SQLite, no Supabase. `nightStore.restoreIntoGroup` applies it.
 */

/** The group the night is going into, as the server holds it. */
export interface GroupBook {
  bookId: string;
  groupName: string;
  /** The book's `player` rows. */
  players: readonly RosterPerson[];
  /** The host's own seat in it, when the host has one — becomes the night's "You". */
  hostPlayerId: PlayerId | null;
}

export type IntoGroup =
  | {
      ok: true;
      /** The night, every id the group's own. */
      night: ImportedNight;
      /** People who played and were not in the book: added to it. */
      added: RosterPerson[];
      /** Names on the night's list who never played, left out. */
      dropped: string[];
      /** The close, ready to queue. */
      closed: ClosedNight;
    }
  | {
      ok: false;
      reason:
        | 'still-playing'
        | 'names-a-stranger'
        | 'duplicate-name'
        | 'does-not-add-up'
        /** A sample night, or one from before ids were uuids: the server takes neither. */
        | 'not-a-server-night';
    };

/** Whether a person did anything at this night. */
const played = (n: ImportedNight, id: PlayerId): boolean =>
  n.players.some((p) => p.id === id && p.atTable) ||
  n.entries.some((e) => e.playerId === id || e.payerId === id) ||
  n.counts.some((c) => c.playerId === id) ||
  (n.payments ?? []).some((p) => p.from === id || p.to === id) ||
  n.rules.some((r) => r.collectorPlayerId === id) ||
  n.acknowledgement?.absorbedByPlayerId === id;

/** Every player id a night refers to, wherever it refers to one. */
function idsReferenced(n: ImportedNight): Set<PlayerId> {
  const ids = new Set<PlayerId>();
  const add = (id: PlayerId | null | undefined): void => {
    if (id != null) ids.add(id);
  };
  for (const e of n.entries) {
    add(e.playerId);
    add(e.payerId);
  }
  for (const c of n.counts) add(c.playerId);
  for (const p of n.payments ?? []) {
    add(p.from);
    add(p.to);
  }
  for (const r of n.rules) {
    add(r.collectorPlayerId);
    for (const s of r.customShares ?? []) add(s.playerId);
    for (const s of r.manualCharges ?? []) add(s.playerId);
    for (const id of r.exemptPlayerIds ?? []) add(id);
  }
  add(n.acknowledgement?.absorbedByPlayerId);
  return ids;
}

function rekeyRule(r: MoneyRule, to: (id: PlayerId) => PlayerId): MoneyRule {
  return {
    ...r,
    collectorPlayerId: to(r.collectorPlayerId),
    ...(r.customShares === undefined
      ? {}
      : { customShares: r.customShares.map((s) => ({ ...s, playerId: to(s.playerId) })) }),
    ...(r.manualCharges === undefined
      ? {}
      : { manualCharges: r.manualCharges.map((s) => ({ ...s, playerId: to(s.playerId) })) }),
    ...(r.exemptPlayerIds === undefined ? {} : { exemptPlayerIds: r.exemptPlayerIds.map(to) }),
  };
}

/** What the engine settles this night from — `settlementInput`, for a night not in the store. */
export function inputOf(n: ImportedNight): SettlementInput {
  return {
    players: n.players,
    entries: n.entries,
    finalCounts: new Map(n.counts.map((c) => [c.playerId, c.amount as Money])),
    rules: n.rules,
    ...(n.roundingMode == null ? {} : { roundingMode: n.roundingMode }),
    timing: timingOf({ ...n, endedAt: n.endedAt }),
    ...(n.acknowledgement ? { acknowledgedDiscrepancy: n.acknowledgement } : {}),
  };
}

/**
 * The night, as the group's book would have it.
 *
 * `mint` makes an id for somebody new to the book; `at` is the moment of the
 * close if the night never had one.
 */
export function intoGroup(
  night: ImportedNight,
  book: GroupBook,
  mint: () => string,
  at: string,
): IntoGroup {
  if (night.status === 'open') return { ok: false, reason: 'still-playing' };
  if (!leavesThePhone(night.sessionId) || night.entries.some((e) => !leavesThePhone(e.id))) {
    return { ok: false, reason: 'not-a-server-night' };
  }

  // Anything the night names must be somebody on its list, or there is no
  // name to match them by and the money would land on nobody.
  const listed = new Set(night.players.map((p) => p.id));
  for (const id of idsReferenced(night)) {
    if (!listed.has(id)) return { ok: false, reason: 'names-a-stranger' };
  }

  // Two people on the night under one name cannot be told apart by name, and
  // name is the only thing the two phones agree on.
  const keeping = night.players.filter((p) => played(night, p.id));
  for (let i = 0; i < keeping.length; i++) {
    for (let j = i + 1; j < keeping.length; j++) {
      if (sameName(keeping[i]!.name, keeping[j]!.name)) return { ok: false, reason: 'duplicate-name' };
    }
  }

  const idOf = new Map<PlayerId, PlayerId>();
  const added: RosterPerson[] = [];
  for (const p of keeping) {
    const there = book.players.find((b) => sameName(b.name, p.name));
    if (there !== undefined) {
      idOf.set(p.id, there.id);
    } else {
      const id = mint();
      idOf.set(p.id, id);
      added.push({ id, name: p.name.trim() });
    }
  }
  const to = (id: PlayerId): PlayerId => idOf.get(id) ?? id;
  const toMaybe = (id: PlayerId | null | undefined): PlayerId | null | undefined =>
    id == null ? id : to(id);

  const nameOf = (p: { id: PlayerId; name: string }): string =>
    book.players.find((b) => b.id === to(p.id))?.name ?? p.name.trim();

  const hostPlayed = book.hostPlayerId !== null && [...idOf.values()].includes(book.hostPlayerId);

  const rekeyed: ImportedNight = {
    ...night,
    groupName: book.groupName,
    players: keeping.map((p) => ({ id: to(p.id), name: nameOf(p), atTable: p.atTable })),
    entries: night.entries.map((e) => ({
      ...e,
      playerId: toMaybe(e.playerId) ?? null,
      payerId: toMaybe(e.payerId) ?? null,
    })),
    counts: night.counts.map((c) => ({ ...c, playerId: to(c.playerId) })),
    rules: night.rules.map((r) => rekeyRule(r, to)),
    ...(night.payments === undefined
      ? {}
      : { payments: night.payments.map((p) => ({ ...p, from: to(p.from), to: to(p.to) })) }),
    ...(night.acknowledgement === undefined
      ? {}
      : {
          acknowledgement: {
            ...night.acknowledgement,
            ...(night.acknowledgement.absorbedByPlayerId === undefined
              ? {}
              : { absorbedByPlayerId: to(night.acknowledgement.absorbedByPlayerId) }),
          },
        }),
    // The member's "You" is not the host's. On the host's phone the night is
    // the host's if the host sat in it, and nobody's otherwise.
    meId: hostPlayed ? book.hostPlayerId : null,
  };

  let closed: ClosedNight;
  try {
    closed = closeOf(
      {
        sessionId: rekeyed.sessionId,
        ...(rekeyed.endedAt == null ? {} : { endedAt: rekeyed.endedAt }),
        occurredAt: Object.fromEntries(rekeyed.entries.map((e) => [e.id, e.occurredAt])),
      },
      inputOf(rekeyed),
      at,
    );
  } catch {
    return { ok: false, reason: 'does-not-add-up' };
  }

  return {
    ok: true,
    night: { ...rekeyed, status: 'settled', endedAt: closed.payload.endedAt },
    added,
    dropped: night.players.filter((p) => !played(night, p.id)).map((p) => p.name),
    closed,
  };
}

/**
 * The queue, for a night moved into a group — in the order the server needs it.
 *
 * The session, then the people new to the book, then the seats, the entries at
 * the seq they were recorded with, the counts, the close, and any payment
 * already ticked. NO RULES AND NO ROSTER RENAMES: those are the group's, the
 * host already has them, and the night carries its own copy of the rules it was
 * played under in the settlement's `rules_snapshot`.
 *
 * Every op id is the one the ordinary queue would give the same row, so this
 * replaces rather than duplicates anything already waiting for it.
 */
export function opsFor(
  night: ImportedNight,
  added: readonly RosterPerson[],
  closed: ClosedNight,
): OutboxItem[] {
  const sessionId = night.sessionId;
  const op = <P>(id: string, kind: OutboxItem['kind'], payload: P): OutboxItem => ({
    id,
    sessionId,
    kind,
    payload,
    attempts: 0,
  });

  const open: SessionOpenPayload = {
    groupName: night.groupName,
    session: {
      id: sessionId,
      startedAt: night.startedAt,
      defaultBuyIn: night.defaultBuyIn,
      ...(night.stakes === null ? {} : { stakes: night.stakes }),
      seatCount: Math.min(Math.max(night.players.length, 1), 30),
      roundingMode: night.roundingMode ?? null,
      tableName: night.tableName ?? null,
    },
  };

  const items: OutboxItem[] = [op(`session-open:${sessionId}`, 'session.open', open)];
  for (const p of added) {
    items.push(op(`player:${p.id}`, 'player.upsert', { groupName: night.groupName, player: p }));
  }
  for (const p of night.players) {
    if (!p.atTable) continue;
    const seat: SeatPayload = { sessionId, playerId: p.id };
    items.push(op(`seat:${sessionId}:${p.id}`, 'seat.upsert', seat));
  }
  for (const e of [...night.entries].sort((a, b) => a.seq - b.seq)) {
    const { occurredAt, note, ...entry } = e;
    const payload: EntryPayload = { ...entry, occurredAt, ...(note === null ? {} : { note }) };
    items.push({ ...op(e.id, 'entry.append', payload) });
  }
  for (const c of night.counts) {
    const count: CountPayload = { sessionId, playerId: c.playerId, amount: c.amount };
    items.push(op(`count:${sessionId}:${c.playerId}`, 'count.upsert', count));
  }
  items.push(op(`close:${sessionId}`, 'session.close', closed.payload));
  for (const p of night.payments ?? []) {
    const paid: PaymentPayload = { sessionId, fromPlayerId: p.from, toPlayerId: p.to, paidAt: p.paidAt };
    items.push(op(`payment:${sessionId}:${p.from}:${p.to}`, 'payment.set', paid));
  }

  // The same gate as every queue* in sync.ts: a row the server could never
  // take must not sit at the head of the line.
  return leavesThePhone(sessionId) ? items : [];
}
