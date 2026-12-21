import { adoptQueue, decideOwner, readOwner, setOwner } from './queueOwner';
import {
  enqueueOp,
  flushOutbox,
  type FlushResult,
  type LedgerEntry,
  type MoneyRule,
  type Money,
  type OutboxItem,
  type OutboxStore,
  type PlayerId,
  type RoundingMode,
} from '@poker-club/core';
import { isSupabaseConfigured, supabase } from './supabase';
import { recordAliases, serverIdOf, toServerIds } from './playerAlias';
import { sameName } from './rosterMerge';
import { isHostNightGate, isNoPlanForGroup } from './planWords';
import { SqliteOutboxStore } from './outboxStore';
import { leavesThePhone } from './queueable';
import { serverCollector } from './ruleIds';
import { canSend, whoIs } from './who';
import { heldBookFor, heldHere, holdOf, noteHandedIn, setHold, type HoldRow } from './hold';
import {
  bookPatch,
  countDelete,
  countRow,
  entryRow,
  paymentDelete,
  paymentRow,
  playerRow,
  playerTermsPatch,
  playerOpensPatch,
  ruleDelete,
  ruleRow,
  seatRow,
  sessionClosedPatch,
  sessionEndedPatch,
  sessionPatch,
  sessionRow,
  settlementRow,
  type BookPayload,
  type ClosePayload,
  type CountPayload,
  type EntryPayload,
  type PaymentPayload,
  type PlayerPayload,
  type PlayerTermsPayload,
  type PlayerOpensPayload,
  type RowDelete,
  type RowPatch,
  type RowWrite,
  type RuleDeletePayload,
  type RulePayload,
  type SeatPayload,
  type SessionEndedPayload,
  type SessionOpenPayload,
  type SessionPatchPayload,
} from './syncRows';

/**
 * The queue, and the one place anything reaches the server from.
 *
 * See `docs/storage-and-sync.md`. The shape in one paragraph: every change is
 * written to the phone first and queued here; the queue drains in order and
 * stops at the first failure; every operation is an idempotent upsert on an id
 * the phone generated, so replaying one the server already has is a no-op. That
 * is what makes "retry until it works" correct rather than dangerous, and it is
 * why there is no merge algorithm anywhere in this app.
 *
 * NOTHING HERE IS ON THE SCREEN'S CRITICAL PATH. A host records money into
 * local SQLite and the screen updates from local state; this drains afterwards
 * and is allowed to fail all evening without anybody noticing. Sharing a night
 * has nothing to do with it — that is about letting somebody watch.
 */

export const outbox = new SqliteOutboxStore();

/**
 * The shape every id in this app has, because every server column is uuid.
 *
 * Nights from before that was true, and the sample night the app seeds itself
 * with, are kept OUT of the queue entirely rather than allowed to fail in it.
 * The queue halts at its first failure — which is exactly right for an entry
 * that arrived before its session, and exactly wrong for a night the server
 * will never accept, which would sit at the head of the line failing forever
 * and block every real night behind it.
 *
 * Such a night stays on the phone and works completely. It simply never leaves.
 *
 * The predicate is `leavesThePhone` in `queueable.ts` — one pure function with
 * a test, rather than this regex written out at each of the seven gates below.
 * See B56 for what it costs when a night slips past it.
 */
const isUuid = leavesThePhone;

/**
 * THE ONE GATE — B162. May this operation be queued?
 *
 * There were fourteen copies of `if (!isUuid(…)) return;` below, and each one
 * was two different decisions written as one line:
 *
 *   · THE SCOPE IS NOT THE SERVER'S — the sample night, a night from before ids
 *     were uuids, a club the phone never minted a real id for. Nothing about it
 *     ever leaves, by design (B56), and there is nothing to say: false, quietly.
 *
 *   · THE SCOPE IS REAL AND SOMETHING INSIDE IT IS NOT — a seat, a count, a
 *     rule, a payment naming an id the server cannot take. That is a thing a
 *     person recorded on a real night that will never arrive, and until now it
 *     was thrown away without a trace: the rules of 12 and 15 December (B159),
 *     every row about the seeded host seat (B132). It still cannot be queued —
 *     one unsendable row stops its night — so it is WRITTEN DOWN instead
 *     (`outbox_dropped`), counted on Tonight (B161) and in `syncStatus`.
 *
 * `sync.noSilentReturn.test.ts` holds this file to it: no queue function may
 * test an id except through here.
 */
async function leaves(
  kind: OutboxItem['kind'],
  opId: string,
  scopeId: string,
  ids: Record<string, string> = {},
): Promise<boolean> {
  if (!isUuid(scopeId)) return false;
  const bad = Object.entries(ids).filter(([, id]) => !isUuid(id));
  if (bad.length === 0) return true;
  await outbox.noteDropped({
    id: opId,
    sessionId: scopeId,
    kind,
    reason: `${bad.map(([what, id]) => `${what} ${id === '' ? '(none)' : id}`).join(', ')}: not an id the server takes`,
  });
  return false;
}

/**
 * Removing something the server never had is not a drop: a rule that could not
 * be sent was never there to delete. The one place an id is tested outside
 * `leaves`, and named so that it cannot be mistaken for one of the fourteen.
 */
const wasNeverSent = (id: string): boolean => !isUuid(id);

// ---------------------------------------------------------------------------
// Queueing
// ---------------------------------------------------------------------------

/**
 * Queue a night's existence: the book, the session, its players, its seats and
 * the rules it was opened with.
 *
 * Called when a night OPENS, not when it is shared. By the first buy-in the
 * server already has everywhere for that buy-in to land.
 */
export async function queueSessionOpen(args: {
  sessionId: string;
  groupName: string;
  startedAt: string;
  defaultBuyIn: number;
  stakes?: string;
  players: ReadonlyArray<{ id: string; name: string; atTable: boolean }>;
  rules: readonly MoneyRule[];
  /** How coarsely the night settles. Null, or absent, is whole dollars. */
  roundingMode?: RoundingMode | null;
  /** What this table is called, where a group is running two. */
  tableName?: string | null;
}): Promise<void> {
  const { sessionId, groupName } = args;
  if (!(await leaves('session.open', `session-open:${sessionId}`, sessionId))) return;

  await enqueueOp<SessionOpenPayload>(outbox, {
    id: `session-open:${sessionId}`,
    sessionId,
    kind: 'session.open',
    payload: {
      groupName,
      session: {
        id: sessionId,
        startedAt: args.startedAt,
        defaultBuyIn: args.defaultBuyIn,
        ...(args.stakes === undefined ? {} : { stakes: args.stakes }),
        seatCount: Math.min(Math.max(args.players.length, 1), 30),
        roundingMode: args.roundingMode ?? null,
        tableName: args.tableName ?? null,
        // B155: the night's own rules, on the night's own row.
        rules: args.rules,
      },
    },
  });

  for (const p of args.players) await queuePlayer(sessionId, groupName, p);
  for (const rule of args.rules) await queueRule(sessionId, groupName, rule);
}

/** A player, and their seat if they are at the table. */
export async function queuePlayer(
  sessionId: string,
  groupName: string,
  player: { id: string; name: string; atTable: boolean },
): Promise<void> {
  if (!(await leaves('player.upsert', `player:${player.id}`, sessionId, { player: player.id }))) return;

  await enqueueOp<PlayerPayload>(outbox, {
    id: `player:${player.id}`,
    sessionId,
    kind: 'player.upsert',
    payload: { groupName, player: { id: player.id, name: player.name } },
  });

  if (player.atTable) {
    await enqueueOp<SeatPayload>(outbox, {
      id: `seat:${sessionId}:${player.id}`,
      sessionId,
      kind: 'seat.upsert',
      payload: { sessionId, playerId: player.id },
    });
  }
}

/**
 * A roster row, with no night behind it.
 *
 * A person belongs to the BOOK, not to a session — `player` has a `book_id` and
 * no session at all — so adding somebody on GR4 with no game running is a
 * complete operation in itself. Until this existed, the only thing that ever
 * queued a player was a night opening, so somebody added between games reached
 * the server if and only if a later night happened to seat them, and a rename
 * never reached it at all.
 *
 * `sessionId` on the queued item is the CLUB's id here. Nothing in the drain
 * reads it for a `player.upsert` — the payload carries the group's name and the
 * book is resolved from that — and the queue needs a non-empty scope for the
 * row, so it carries the scope this operation actually has. It passes the uuid
 * gate for the same reason a session does: a club id is a uuid the phone minted.
 */
export async function queueRosterPlayer(
  clubId: string,
  groupName: string,
  player: { id: string; name: string },
): Promise<void> {
  if (!(await leaves('player.upsert', `player:${player.id}`, clubId, { player: player.id }))) return;

  await enqueueOp<PlayerPayload>(outbox, {
    id: `player:${player.id}`,
    sessionId: clubId,
    kind: 'player.upsert',
    payload: { groupName, player: { id: player.id, name: player.name } },
  });
}

export async function queueRule(
  sessionId: string,
  groupName: string,
  rule: MoneyRule,
): Promise<void> {
  /* B159: a collector the server cannot take is resolved when it is sent
     (`serverCollector`), not a reason to keep the rule on the phone for ever. */
  if (!(await leaves('rule.upsert', `rule:${rule.id}`, sessionId, { rule: rule.id }))) return;

  await enqueueOp<RulePayload>(outbox, {
    id: `rule:${rule.id}`,
    sessionId,
    kind: 'rule.upsert',
    payload: { groupName, rule },
  });
}

export async function queueCount(
  sessionId: string,
  playerId: PlayerId,
  amount: Money,
): Promise<void> {
  if (!(await leaves('count.upsert', `count:${sessionId}:${playerId}`, sessionId, { player: playerId }))) return;

  await enqueueOp<CountPayload>(outbox, {
    // One per player per night: counting somebody twice replaces the first.
    id: `count:${sessionId}:${playerId}`,
    sessionId,
    kind: 'count.upsert',
    payload: { sessionId, playerId, amount },
  });
}

/**
 * That player's stack has been cashed out, so the count of it is spent — B85.
 *
 * THE SAME OP ID AS THE UPSERT, deliberately: a count queued on a dead signal
 * and then cashed out before the queue drains must not reach the server as a
 * stack still on the table. One id per player per night means the delete
 * REPLACES the pending write rather than racing it.
 */
export async function queueCountCleared(sessionId: string, playerId: PlayerId): Promise<void> {
  const countId = `count:${sessionId}:${playerId}`;
  // A count that was never sent has nothing on the server to clear — and it is
  // no longer a count that failed to arrive, either.
  if (wasNeverSent(playerId)) {
    await outbox.forgetDropped(countId);
    return;
  }
  if (!(await leaves('count.delete', countId, sessionId))) return;

  await enqueueOp<{ sessionId: string; playerId: PlayerId }>(outbox, {
    id: `count:${sessionId}:${playerId}`,
    sessionId,
    kind: 'count.delete',
    payload: { sessionId, playerId },
  });
}

/**
 * What the group is set up as: its name, its money, its blinds, its rounding.
 *
 * THE RENAME IS WHY THIS CARRIES TWO NAMES. A payload names its book by the
 * group's name, because the phone never learns the book's id — so renaming a
 * club would look to `ensureBook` like a group it has never heard of, and it
 * would mint a SECOND book and split the group across the two. `previousName`
 * is what the club was called when the queue last spoke, and the drain asks for
 * either. The patch then writes the new name, so the next operation resolves on
 * it and the old name is never needed again.
 *
 * The club's id is the scope, exactly as it is for a roster row: nothing in the
 * drain reads it for this kind, and the queue wants the scope the operation
 * actually has.
 */
export async function queueBook(args: {
  clubId: string;
  groupName: string;
  previousName?: string;
  book: BookPayload['book'];
}): Promise<void> {
  if (!(await leaves('book.upsert', `book:${args.clubId}`, args.clubId))) return;

  const id = `book:${args.clubId}`;

  /*
   * THE ONE FIELD HERE THAT IS A MEMORY RATHER THAN A STATE. Every other value
   * is replaced by the latest answer, which is what makes one operation per
   * club correct. The previous name is not: a club renamed twice before the
   * queue drains must still be looked up under the name the SERVER has, not
   * under the one it had in between — which never reached it either.
   */
  const queued = (await outbox.peek(id))?.payload as BookPayload | undefined;
  const previous = queued?.previousName ?? args.previousName;

  await enqueueOp<BookPayload>(outbox, {
    id,
    sessionId: args.clubId,
    kind: 'book.upsert',
    payload: {
      groupName: args.groupName,
      ...(previous === undefined || previous === args.groupName
        ? {}
        : { previousName: previous }),
      book: args.book,
    },
  });
}

/**
 * Whether this phone holds a settings change for this group that has not
 * reached the server yet. While it does, the phone's answer is the newer one
 * and a pull must not write the server's older answer over it.
 */
export async function bookSettingsQueued(clubId: string): Promise<boolean> {
  return (await outbox.peek(`book:${clubId}`)) != null;
}

/**
 * A night changed after it opened — how far through it is, what the table is
 * called, how coarsely it settles.
 *
 * ONE OP PER NIGHT, REPLACED IN PLACE, because these are three columns of one
 * row and the last answer for each is the only one worth sending. Which is why
 * a caller passes the night's WHOLE current state rather than the field it just
 * changed: the second op takes the first one's place in the line, so a partial
 * payload would drop the rename that the status change replaced.
 *
 * `settled` is not one of the statuses here — closing writes the settlement
 * first and moves the status after it, in one operation, so that a night can
 * never be marked finished with no result behind it.
 */
export async function queueSessionPatch(patch: SessionPatchPayload): Promise<void> {
  if (!(await leaves('session.patch', `session-patch:${patch.sessionId}`, patch.sessionId))) return;

  await enqueueOp<SessionPatchPayload>(outbox, {
    id: `session-patch:${patch.sessionId}`,
    sessionId: patch.sessionId,
    kind: 'session.patch',
    payload: patch,
  });
}

/**
 * The end time of a night that has already closed — B87.
 *
 * ITS OWN OPERATION AND ITS OWN PLACE IN THE LINE, not a field on the patch
 * above. Two reasons, and the second is the one that would bite:
 *
 *   1. The server allows `ended_at` only on a settled session, so the column
 *      can only be sent by a caller that knows the night has closed. See
 *      `sessionEndedPatch`.
 *   2. `queueSessionPatch` returns early for a settled night and its op id is
 *      one per night, replaced in place. Folding this into it would mean a
 *      correction either being dropped by that early return or taking the place
 *      of a pending patch about a different night's settings.
 *
 * `closeNight` is where an end time first reaches the server, riding with the
 * settlement. This is only ever the correction afterwards.
 */
export async function queueSessionEnded(payload: SessionEndedPayload): Promise<void> {
  if (!(await leaves('session.ended', `session-ended:${payload.sessionId}`, payload.sessionId))) return;

  await enqueueOp<SessionEndedPayload>(outbox, {
    id: `session-ended:${payload.sessionId}`,
    sessionId: payload.sessionId,
    kind: 'session.ended',
    payload,
  });
}

/** Whether the host lets somebody open a game on their own — B154. */
export async function queuePlayerOpens(clubId: string, opens: PlayerOpensPayload): Promise<void> {
  if (!(await leaves('player.opens', `player-opens:${opens.playerId}`, clubId, { player: opens.playerId }))) return;

  await enqueueOp<PlayerOpensPayload>(outbox, {
    id: `player-opens:${opens.playerId}`,
    sessionId: clubId,
    kind: 'player.opens',
    payload: opens,
  });
}

/** Whether this phone holds a change to somebody's terms the server has not had yet — B160. */
export async function playerTermsQueued(playerId: string): Promise<boolean> {
  return (await outbox.peek(`player-terms:${playerId}`)) != null;
}

/** Whether this phone holds a change to that mark the server has not had yet. */
export async function playerOpensQueued(playerId: string): Promise<boolean> {
  return (await outbox.peek(`player-opens:${playerId}`)) != null;
}

/** Whether somebody pays the kitty, and whether they are still offered a seat. */
export async function queuePlayerTerms(
  clubId: string,
  terms: PlayerTermsPayload,
): Promise<void> {
  if (!(await leaves('player.terms', `player-terms:${terms.playerId}`, clubId, { player: terms.playerId }))) return;

  await enqueueOp<PlayerTermsPayload>(outbox, {
    id: `player-terms:${terms.playerId}`,
    sessionId: clubId,
    kind: 'player.terms',
    payload: terms,
  });
}

/**
 * A rule the group no longer has.
 *
 * The SAME id as the upsert it replaces, which is what makes a rule added and
 * deleted before the next drain leave nothing behind: the delete takes the
 * upsert's place in the line rather than following it, and the server is never
 * told about a rule that did not outlive one evening.
 */
export async function queueRuleDelete(
  scopeId: string,
  groupName: string,
  ruleId: string,
): Promise<void> {
  if (!(await leaves('rule.delete', `rule:${ruleId}`, scopeId)) || wasNeverSent(ruleId)) return;

  await enqueueOp<RuleDeletePayload & { groupName: string }>(outbox, {
    id: `rule:${ruleId}`,
    sessionId: scopeId,
    kind: 'rule.delete',
    payload: { groupName, ruleId },
  });
}

/** A transfer paid, or a tick taken back. See `paymentRow` for why one kind. */
export async function queuePayment(payload: PaymentPayload): Promise<void> {
  const paymentId = `payment:${payload.sessionId}:${payload.fromPlayerId}:${payload.toPlayerId}`;
  if (
    !(await leaves('payment.set', paymentId, payload.sessionId, {
      from: payload.fromPlayerId,
      to: payload.toPlayerId,
    }))
  ) {
    return;
  }

  await enqueueOp<PaymentPayload>(outbox, {
    id: `payment:${payload.sessionId}:${payload.fromPlayerId}:${payload.toPlayerId}`,
    sessionId: payload.sessionId,
    kind: 'payment.set',
    payload,
  });
}

export async function queueClose(payload: ClosePayload): Promise<void> {
  if (!(await leaves('session.close', `close:${payload.sessionId}`, payload.sessionId))) return;

  await enqueueOp<ClosePayload>(outbox, {
    id: `close:${payload.sessionId}`,
    sessionId: payload.sessionId,
    kind: 'session.close',
    payload,
  });
}

// ---------------------------------------------------------------------------
// Draining
// ---------------------------------------------------------------------------

/**
 * The host's book ids, resolved once per drain, KEYED BY THE GROUP'S NAME.
 *
 * The phone never learns a book's id — a book is the server's own row — so every
 * payload carries the group's name instead and the first operation that needs an
 * id looks it up or creates it.
 *
 * IT USED TO BE ONE ID FOR THE WHOLE ACCOUNT: `select id from book limit 1`,
 * whatever group the payload named. A host with two groups therefore wrote both
 * of them into whichever book came back first — and `player` is unique on
 * (book_id, lower(display_name)), so the second group's Petr was refused by the
 * database. The queue halts at its first failure, on purpose, so that refusal
 * stopped every night behind it from ever leaving the phone, permanently, with
 * nothing on any screen but a rising number of things waiting.
 */
const books = new Map<string, string>();

/*
 * B48 — THE ADMIN'S OWN SEAT IS THEIRS ON THE SERVER. Nothing ever bound it, so
 * every group's admin read as a blank wherever the server names them: the
 * invite screen's "{admin} added you as {name}", "kept by {admin}" under a past
 * night, the delete-account sheet. `bind_my_seat` (0029) binds it; the server
 * checks it is the caller's own group and a free seat, and answers no to
 * anything else without raising.
 *
 * WHICH ROW IS THE ADMIN'S is a fact this phone holds and the server does not,
 * so the club store tells this file through a resolver — a function rather
 * than an import, because `clubStore` already imports this file.
 *
 * It is asked twice, and both are needed: when a group's book is first
 * resolved this run (a group that reached the server before 0029, which is
 * every group there is), and right after the admin's roster row is sent (a new
 * group, whose seat does not exist on the server until that write lands). A
 * failure is ignored: a project without 0029 has no such function, and the
 * cost of not binding is a blank name, never a lost write.
 */
let adminSeatOf: (groupName: string) => string | null = () => null;

/** The club store says which roster row is each group's admin. */
export function resolveAdminSeatWith(resolve: (groupName: string) => string | null): void {
  adminSeatOf = resolve;
}

async function bindAdminSeat(groupName: string): Promise<void> {
  const seat = adminSeatOf(groupName);
  if (seat === null) return;
  try {
    // B133: the seat as the book knows it.
    await supabase.rpc('bind_my_seat', { target_player_id: await serverIdOf(seat) });
  } catch {
    // No 0029 on this project, or no signal: the next sync asks again.
  }
}

/**
 * Send what is queued, oldest first.
 *
 * Safe to call as often as you like: it is a no-op with nothing queued, with no
 * project configured, or with nobody signed in. The signed-out check is not an
 * optimisation — signing in is optional in this app, so most writes happen with
 * no account at all, and without it every buy-in would fire a request certain
 * to be refused.
 *
 * Signed out, the queue simply keeps filling. Sign in on Tuesday and the whole
 * of Saturday's night goes up.
 */
/**
 * ONE DRAIN AT A TIME.
 *
 * Until the retry timer existed, two drains overlapping was a near-impossibility
 * — they ran after a write and from one button. Now every write pushes, the app
 * pushes when it comes to the foreground, and a timer pushes while anything is
 * waiting, so overlapping is the ordinary case.
 *
 * What overlapping costs: `flushOutbox` reads a batch, sends it, and only then
 * removes it, so two runs read the SAME batch and send it twice. The server is
 * unharmed — every operation is an idempotent upsert on an id the phone
 * generated, which is the property the whole queue is built on — but it is the
 * same night sent twice over somebody's mobile data, and `books.clear()` below
 * would empty the id cache underneath a run already using it.
 *
 * A caller that arrives mid-drain gets the drain already running. That is not
 * quite "your operations have been sent" — anything queued after the in-flight
 * run read its batch waits for the next one — and it is the right trade for the
 * one caller that cares: `Sync now` returning promptly with the queue still
 * emptying beats it blocking, and the timer is right behind it.
 */
let inFlight: Promise<FlushResult> | null = null;

export async function drain(): Promise<FlushResult> {
  if (inFlight !== null) return inFlight;
  inFlight = run();
  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

async function run(): Promise<FlushResult> {
  if (!isSupabaseConfigured) return { pushed: 0, remaining: await outbox.count() };

  /*
   * WHO, not whether — B91. This asked for a session and got one from a phone
   * that had done nothing but open somebody's share link: `redeemShareToken`
   * and `redeemInvite` both sign in anonymously first, and an anonymous user
   * is refused by every row policy that guards a book. The queue halts at its
   * first failure on purpose, so one push under that session parks the whole
   * book behind a refusal it can never get past.
   */
  const { data } = await supabase.auth.getSession();

  /*
   * A PHONE WITH NO ACCOUNT SENDS ONE THING: the night it was handed with a
   * code (`0017_nothing_lost.sql`). The server lets an anonymous caller write
   * exactly the nights passed to it, and refuses everything else — which is
   * B91's hazard, a refusal parking the whole queue. So such a phone drains a
   * view of the queue holding only those nights, in their order, and leaves
   * everything else waiting for an account.
   */
  const store = canSend(data.session)
    ? outbox
    : whoIs(data.session).kind === 'anonymous'
      ? await handedNightsOnly()
      : null;
  if (store === null) return { pushed: 0, remaining: await outbox.count() };

  /*
   * AND WHOSE QUEUE IT IS — `queueOwner.ts`. A different account signed in on
   * a phone holding another account's unsent nights sends nothing until the
   * person says which way (owner, 30 November: ask first).
   */
  const user = data.session?.user;
  if (store === outbox && user !== undefined) {
    const me = { id: user.id, email: user.email ?? null };
    const waiting = await outbox.count();
    const said = decideOwner(await readOwner(), me, waiting);
    if (said.verdict === 'hold') return { pushed: 0, remaining: waiting };
    await setOwner(said.store);
  }

  books.clear(); // re-resolved per drain, in case the account changed

  return flushOutbox(store, async (items) => {
    // Sequentially, in order, inside the batch. A batch may hold a session and
    // the entries that depend on it, and the server would refuse the second
    // before the first. Anything already sent is an idempotent upsert, so a
    // failure halfway is retried from the top of the batch without harm.
    for (const item of items) await send(item);
  });
}

/** The queue, narrowed to the nights this phone was handed. See `run`. */
async function handedNightsOnly(): Promise<OutboxStore> {
  const ids = await heldHere();
  const view: OutboxStore = {
    add: (item) => outbox.add(item),
    pending: (limit) => outbox.pendingIn(ids, limit),
    pendingExcept: (skip, limit) => outbox.pendingIn(ids.filter((id) => !skip.includes(id)), limit),
    remove: (entryIds) => outbox.remove(entryIds),
    markAttempt: (id, error) => outbox.markAttempt(id, error),
    highestSeq: (sessionId) => outbox.highestSeq(sessionId),
    count: () => outbox.countIn(ids),
    forgetSession: (sessionId) => outbox.forgetSession(sessionId),
  };
  return view;
}

/**
 * HAND IN what this phone has queued for a night it no longer writes — 0017.
 *
 * The server keeps each operation exactly as it was queued, beside the night,
 * waiting; the phone recording the night adds it or leaves it out, and either
 * way it stays on the server saying which. Only once the server has them are
 * they taken out of this phone's queue. A failure leaves them queued, and the
 * queue halts on them — correctly, because the only thing that fails here is
 * the network, and the next drain hands them in.
 *
 * Returns how many were handed in.
 */
export async function handIn(sessionId: string): Promise<number> {
  const items = await outbox.forSession(sessionId);
  if (items.length === 0) return 0;

  const { error } = await supabase.rpc('hand_in_late_changes', {
    target_session_id: sessionId,
    changes: items.map((i) => ({
      op_id: i.id,
      kind: i.kind,
      payload: i.payload,
      // An entry carries the moment it happened; anything else is placed at
      // the moment it was handed in.
      queued_at: (i.payload as { occurredAt?: string } | null)?.occurredAt ?? null,
    })),
  });
  if (error) throw new Error(`hand in: ${error.message}`);

  await outbox.remove(items.map((i) => i.id));
  await noteHandedIn(sessionId, items.length);
  return items.length;
}

async function send(item: OutboxItem): Promise<void> {
  // A night from before ids were uuids can still queue entries — the queue is
  // where their seq numbers come from — so this is the last gate before one
  // reaches a server that would refuse it forever. Returning marks it done and
  // drops it, which keeps a sample night from blocking every real one behind
  // it. The night itself is untouched and still works on the phone.
  if (!isUuid(item.sessionId)) return;

  /*
   * A NIGHT ANOTHER PHONE IS RECORDING. See `hold.ts`. Its ledger refuses this
   * phone, and a refusal halts the queue in front of every night behind it —
   * so whatever is queued for it is HANDED IN instead (0017), kept on the
   * server for the phone recording the night to add. The night store refuses
   * to make anything new for it; this is for what was already queued when the
   * night moved.
   */
  const held = await holdOf(item.sessionId);
  if (held?.hold === 'away') {
    await handIn(item.sessionId);
    return;
  }

  try {
    await deliver(item, held);
  } catch (e) {
    if (e instanceof MemberOfGroup && DROPPED_FOR_A_MEMBER.has(item.kind)) return;
    if (held !== null && (await movedAway(item.sessionId))) return;
    throw e;
  }
}

/**
 * Was this refusal the night moving — taken back by its host while this phone
 * still had something to send?
 *
 * Asked only of a night that has been part of a handover, and only after a send
 * has failed, so an ordinary night pays nothing for it. If the server says the
 * night is no longer this phone's, the night is marked away and everything
 * queued for it is handed in (`handIn`) rather than left to halt the queue. Any
 * other answer, including no answer at all, leaves the failure to be retried.
 */
async function movedAway(sessionId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('night_hold', { target_session_id: sessionId });
  if (error !== null || data === null) return false;
  if ((data as { yours: boolean }).yours) return false;

  await setHold(sessionId, 'away');
  try {
    await handIn(sessionId);
  } catch {
    // Marked away, so the next drain hands them in; this one reports the
    // original failure.
    return false;
  }
  return true;
}

async function deliver(queued: OutboxItem, held: HoldRow | null): Promise<void> {
  /* B133: every id the book holds under another, swapped for the book's. */
  const item: OutboxItem = { ...queued, payload: await toServerIds(queued.payload) };

  /*
   * The book a row belongs in. For a night this phone was PASSED, it is the one
   * the server named when the code was redeemed: this account hosts no book of
   * that name, and `ensureBook` looking it up by name would find nothing and
   * make a second one. Club-scoped operations have no hold and resolve as ever.
   */
  const bookFor = (groupName: string, previousName?: string): Promise<string> =>
    held?.bookId != null ? Promise.resolve(held.bookId) : ensureBook(groupName, previousName);

  switch (item.kind) {
    case 'session.open': {
      const p = item.payload as SessionOpenPayload;
      return write(sessionRow(p, await bookFor(p.groupName)));
    }
    case 'player.upsert': {
      const p = item.payload as PlayerPayload;
      const bookId = await bookFor(p.groupName);
      try {
        await write(playerRow(p, bookId));
      } catch (e) {
        /*
         * B133. The book has this name under another id — a roster re-typed on
         * a fresh install. One name is one person in a book, so this phone's
         * row IS that one: remember it, count the send as done, and let every
         * row behind it go up under the book's id. Before this, the refusal
         * halted the queue for good.
         */
        const theirs = isNameTaken(e) ? await bookRowNamed(bookId, p.player.name) : null;
        if (theirs === null) throw e;
        await recordAliases([{ local: (queued.payload as PlayerPayload).player.id, server: theirs }]);
      }
      // A night this phone was passed is somebody else's group: no seat to bind.
      const mine = adminSeatOf(p.groupName);
      if (held?.bookId == null && mine !== null && (await serverIdOf(mine)) === (await serverIdOf(p.player.id))) {
        await bindAdminSeat(p.groupName);
      }
      return;
    }
    case 'seat.upsert':
      return write(seatRow(item.payload as SeatPayload));
    case 'entry.append':
      return write(entryRow(item.sessionId, item.payload as EntryPayload));
    case 'rule.upsert': {
      const p = item.payload as RulePayload;
      const seat = adminSeatOf(p.groupName);
      const collector = serverCollector(
        p.rule.collectorPlayerId,
        seat === null ? null : await serverIdOf(seat),
      );
      // Nobody the server could name holds it, and nothing on this phone can
      // say who: the rule stays here rather than halt the queue (B159).
      if (collector === null) return;
      return write(ruleRow({ ...p, rule: { ...p.rule, collectorPlayerId: collector } }, await bookFor(p.groupName)));
    }
    case 'count.upsert':
      return write(countRow(item.payload as CountPayload));
    case 'count.delete':
      return remove(countDelete(item.payload as { sessionId: string; playerId: PlayerId }));
    case 'session.close':
      return sendClose(item.payload as ClosePayload);
    case 'book.upsert': {
      const p = item.payload as BookPayload;
      return patch(bookPatch(p, await bookFor(p.groupName, p.previousName)));
    }
    case 'session.patch':
      return patch(sessionPatch(item.payload as SessionPatchPayload));
    case 'session.ended':
      return patch(sessionEndedPatch(item.payload as SessionEndedPayload));
    case 'player.terms':
      return patch(playerTermsPatch(item.payload as PlayerTermsPayload));
    case 'player.opens':
      return patch(playerOpensPatch(item.payload as PlayerOpensPayload));
    case 'rule.delete': {
      const p = item.payload as RuleDeletePayload & { groupName: string };
      return remove(ruleDelete(p, await bookFor(p.groupName)));
    }
    case 'payment.set': {
      const p = item.payload as PaymentPayload;
      return p.paidAt === null ? remove(paymentDelete(p)) : write(paymentRow(p));
    }
  }
}

/** The book's refusal of a second row under a name it already holds. */
export const isNameTaken = (e: unknown): boolean =>
  /player_unique_name_per_book/.test(e instanceof Error ? e.message : String(e));

/** The id of the book's row under this name, or null if it cannot be read. */
async function bookRowNamed(bookId: string, name: string): Promise<string | null> {
  const { data, error } = await supabase.from('player').select('id, display_name').eq('book_id', bookId);
  if (error !== null || data === null) return null;
  const hit = (data as Array<{ id: string; display_name: string }>).find((r) => sameName(r.display_name, name));
  return hit?.id ?? null;
}

/** One row, upserted exactly as `syncRows` describes it. */
async function write(w: RowWrite): Promise<void> {
  const { error } = await supabase
    .from(w.table)
    .upsert([w.row], {
      onConflict: w.onConflict,
      ...(w.ignoreDuplicates === true ? { ignoreDuplicates: true } : {}),
    });
  if (error) {
    /*
     * A night the server would not open — `0021`: no plan, or a Regular's host
     * night already spent this period. The phone gated O1 before this night
     * was made, so it is a plan that ran out between the two, or a stale
     * answer. The night stays on the phone, like a group with no plan.
     * ⚠ COPY NOT DRAWN, listed in `docs/screens.md`.
     */
    if (w.table === 'session' && isHostNightGate(error.message)) {
      throw new Error(
        'This account can’t open a game on the server right now — no plan, or the host night is used. The night is safe on this phone and goes up once it can.',
      );
    }
    throw new Error(`${w.table}: ${error.message}`);
  }
}

/**
 * The book this group's rows belong in — found by name, and made if there is
 * none.
 *
 * TWO THINGS HERE ARE LOAD-BEARING.
 *
 * It asks for books this account HOSTS. Since `0007_player_identity.sql` an
 * account can also read the books it is merely a member of, so an unfiltered
 * select can return somebody else's book — and every write that followed would
 * be refused by the host policy, for ever, at the head of the queue.
 *
 * It matches on the group's NAME, so two groups are two books. `previousName`
 * is how a rename survives that: the club is looked up under what it used to be
 * called, and the patch riding on the same operation writes the new name, after
 * which the old one is never asked for again.
 */
/**
 * Some columns of a row that already exists.
 *
 * NOT AN UPSERT, and the difference matters: an update against a row that is
 * not there is a no-op, where an upsert would be an insert missing every NOT
 * NULL column the patch does not carry. The server refuses that, and the queue
 * halts at its first failure — so the cost of a setting arriving before the row
 * it describes is one lost setting rather than a night that never leaves.
 */
async function patch(p: RowPatch): Promise<void> {
  // A patch naming no column is not an empty update, it is a malformed request.
  // `sessionPatch` builds itself from optional fields, so this is reachable.
  if (Object.keys(p.patch).length === 0) return;

  const { error } = await supabase.from(p.table).update(p.patch).eq('id', p.matchId);
  if (error) throw new Error(`${p.table}: ${error.message}`);
}

/** A row taken back out. Only ever a rule the group deleted or a tick untapped. */
async function remove(d: RowDelete): Promise<void> {
  const { error } = await supabase.from(d.table).delete().match(d.match);
  if (error) throw new Error(`${d.table}: ${error.message}`);
}

/**
 * Raised when a write needs a group this account belongs to but does not host.
 * See `ensureBook` and `deliver` — B140.
 */
export class MemberOfGroup extends Error {
  constructor(groupName: string) {
    /* ⚠ COPY NOT DRAWN, listed in `docs/screens.md`. */
    super(
      `${groupName} is hosted by someone else, so this phone can’t add a game to it. The game is safe on this phone.`,
    );
    this.name = 'MemberOfGroup';
  }
}

/** Whether this account holds a claimed seat in a book of that name hosted by another account. */
async function memberOfAnother(groupName: string, me: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('player')
    .select('id, book!inner(group_name, host_user_id)')
    .eq('claimed_by_user_id', me)
    .eq('book.group_name', groupName)
    .neq('book.host_user_id', me)
    .limit(1);
  // Unanswered is not "no": creating a group on a guess is the fault itself.
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/**
 * What a member's phone queued about a group it does not host, and is dropped
 * rather than sent — B140. The group's settings and roster are the host's: the
 * server already holds them, and would refuse these for ever at the head of the
 * queue. A night's own writes are NOT here — `session.open` and everything
 * behind it stay queued and halt with the reason, because that is money.
 */
export const DROPPED_FOR_A_MEMBER: ReadonlySet<string> = new Set([
  'book.upsert',
  'player.upsert',
  'rule.upsert',
  'rule.delete',
]);

async function ensureBook(groupName: string, previousName?: string): Promise<string> {
  const known = books.get(groupName);
  if (known !== undefined) return known;

  const { data: auth } = await supabase.auth.getSession();
  const hostId = auth.session?.user.id;
  if (hostId === undefined) throw new Error('Not signed in');

  /* A group whose night this phone was passed: its book is the host's, and
     this account must not make one of its own. See `heldBookFor`. */
  const held = await heldBookFor(groupName);
  if (held !== null) {
    books.set(groupName, held);
    return held;
  }

  const names = previousName === undefined ? [groupName] : [groupName, previousName];
  const { data: existing, error } = await supabase
    .from('book')
    .select('id, group_name')
    .eq('host_user_id', hostId)
    .in('group_name', names);
  if (error) throw new Error(error.message);

  const found =
    existing?.find((b) => b.group_name === groupName) ??
    existing?.find((b) => b.group_name === previousName);
  if (found !== undefined) {
    const id = found.id as string;
    books.set(groupName, id);
    await bindAdminSeat(groupName);
    return id;
  }

  /*
   * NOT A GROUP THIS ACCOUNT MAY MAKE — B140. A member's phone holds the
   * group it joined under the group's own name, and finding no book of that
   * name HOSTED by this account is exactly what it should find. Creating one
   * would split the group in two on the server: every night recorded here
   * would land in a book nobody else can see. On 12 December only a missing
   * profile name (book_insert_needs_name) stood between a member and that.
   */
  if (await memberOfAnother(groupName, hostId)) throw new MemberOfGroup(groupName);

  const { data: created, error: createError } = await supabase
    .from('book')
    .insert({ host_user_id: hostId, group_name: groupName })
    .select('id')
    .single();
  /*
   * NO PLAN, NO NEW GROUP — 0018. The server's own words are a row-level
   * security violation, which a host reads as a broken app. The night is not
   * lost either way: it stays on the phone and in the queue, and goes up the
   * moment the account has a plan.
   *
   * ⚠ COPY NOT DRAWN, listed in `docs/screens.md`.
   */
  if (createError) {
    if (isNoPlanForGroup(createError.message)) {
      throw new Error(
        'This account has no plan, and starting a group on the server needs one. The night is safe on this phone and goes up once there is a plan.',
      );
    }
    throw new Error(createError.message);
  }

  const id = created.id as string;
  books.set(groupName, id);
  return id;
}

/**
 * The night's record: the frozen settlement, then the session going settled.
 *
 * In that order. The settlement is the thing worth keeping — if the status
 * update fails, a settled night reads as live for a while, which is a cosmetic
 * problem. The reverse would be a night marked finished with no result behind
 * it, which is a lie.
 */
async function sendClose(p: ClosePayload): Promise<void> {
  const { data: auth } = await supabase.auth.getSession();
  const hostId = auth.session?.user.id;
  if (hostId === undefined) throw new Error('Not signed in');

  await write(settlementRow(p, hostId));
  await patch(sessionClosedPatch(p));
}

// ---------------------------------------------------------------------------
// What the host is told
// ---------------------------------------------------------------------------

export interface SyncStatus {
  waiting: number;
  lastError: string | null;
  /** Operations that could never be sent and were written down instead — B162. */
  dropped: number;
}

export const syncStatus = (): Promise<SyncStatus> => outbox.status();

/**
 * The account whose nights are held on this phone, or undefined when nothing
 * is held — what Settings and `/other-account` read. See `queueOwner.ts`.
 */
export async function heldFor(): Promise<{ email: string | null; waiting: number } | undefined> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!canSend(data.session) || user === undefined) return undefined;
  const me = { id: user.id, email: user.email ?? null };
  const waiting = await outbox.count();
  const said = decideOwner(await readOwner(), me, waiting);
  return said.verdict === 'hold' ? { email: said.owner.email, waiting } : undefined;
}

/** "Add them to my account", then send. */
export async function adoptHeldNights(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (user === undefined) return;
  await adoptQueue({ id: user.id, email: user.email ?? null });
  void drain().catch(() => undefined);
}
