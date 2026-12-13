import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { HOST_ID } from './hostSeat';
import { planRekey, rekeyStatements, SEED_SEAT_IN_PLAY } from './hostRekey';

/**
 * B132 — the phone's own seat, off `seed-marek` and onto a real id. The plan is
 * pure; the rewrite runs against a real SQLite, because "settled nights keep
 * their rows" is one WHERE clause and invisible in the string.
 */

const KAKLEBI = 'f99d4b26-9197-420a-8335-d939a27a498d';
const ANDRO = '5ee7ffe4-ba98-47ae-9dea-e7975666915c';
const VAHICKA = 'd5a7eb91-1c97-4c66-9d54-1a0604fc1504';

describe('which id the seat takes', () => {
  const club = (memberIds: string[], bookId: string | null = KAKLEBI) => ({
    id: 'club',
    name: 'Kaklebi',
    bookId,
    memberIds,
  });

  it("the owner's phone adopts the Andro row written for him — never a second one", () => {
    expect(planRekey(club([HOST_ID, VAHICKA]), [{ book_id: KAKLEBI, player_id: ANDRO }], new Set([KAKLEBI]))).toEqual({
      kind: 'adopt',
      target: ANDRO,
      merge: false,
    });
  });

  it("a member's phone merges the seed seat into the one it claimed", () => {
    expect(planRekey(club([HOST_ID, VAHICKA, ANDRO]), [{ book_id: KAKLEBI, player_id: VAHICKA }], new Set())).toEqual({
      kind: 'adopt',
      target: VAHICKA,
      merge: true,
    });
  });

  it('a host with no seat in their own book gets a fresh one', () => {
    expect(planRekey(club([HOST_ID]), [], new Set([KAKLEBI]))).toEqual({ kind: 'mint' });
  });

  it('a club never on the server, and an account with no seat anywhere, gets a fresh one', () => {
    expect(planRekey(club([HOST_ID], null), [], new Set())).toEqual({ kind: 'mint' });
  });

  it('waits where it cannot tell: an unmatched club, or a book that is not theirs', () => {
    expect(planRekey(club([HOST_ID], null), [{ book_id: KAKLEBI, player_id: ANDRO }], new Set())).toEqual({
      kind: 'wait',
    });
    expect(planRekey(club([HOST_ID]), [], new Set())).toEqual({ kind: 'wait' });
  });

  it('does nothing once the seat has a real id', () => {
    expect(planRekey(club([ANDRO]), [{ book_id: KAKLEBI, player_id: ANDRO }], new Set())).toEqual({ kind: 'wait' });
  });
});

describe('the rewrite', () => {
  let db: DatabaseSync;
  beforeEach(() => {
    db = new DatabaseSync(':memory:');
    db.exec(`
      CREATE TABLE club (id TEXT, rules_json TEXT);
      CREATE TABLE club_member (club_id TEXT, id TEXT, name TEXT, PRIMARY KEY (club_id, id));
      CREATE TABLE night (session_id TEXT, group_name TEXT, status TEXT, seed_version INTEGER, me_id TEXT);
      CREATE TABLE night_player (session_id TEXT, id TEXT);
      CREATE TABLE night_entry (session_id TEXT, player_id TEXT, payer_id TEXT);
    `);
    db.prepare(`INSERT INTO club VALUES ('club', ?)`).run(JSON.stringify([{ collectorPlayerId: HOST_ID }]));
    db.prepare(`INSERT INTO club_member VALUES ('club', ?, 'Andro')`).run(HOST_ID);
    db.prepare(`INSERT INTO night VALUES ('sample', 'Kaklebi', 'open', 3, ?)`).run(HOST_ID);
    db.prepare(`INSERT INTO night VALUES ('dec12', 'Kaklebi', 'settled', NULL, ?)`).run(HOST_ID);
  });
  const run = (merge: boolean): void => {
    for (const st of rekeyStatements('club', 'Kaklebi', ANDRO, merge)) db.prepare(st.sql).run(...st.args);
  };
  const one = (sql: string): unknown => Object.values(db.prepare(sql).get() as object)[0];

  it('moves the roster row, the collector in the rules, and who is "you" on real nights', () => {
    run(false);
    expect(one(`SELECT id FROM club_member`)).toBe(ANDRO);
    expect(one(`SELECT rules_json FROM club`)).toContain(ANDRO);
    expect(one(`SELECT me_id FROM night WHERE session_id = 'dec12'`)).toBe(ANDRO);
    // The sample night is the demo's, and keeps its cast.
    expect(one(`SELECT me_id FROM night WHERE session_id = 'sample'`)).toBe(HOST_ID);
  });

  it('merging leaves one row, the claimed one', () => {
    db.prepare(`INSERT INTO club_member VALUES ('club', ?, 'Andro')`).run(ANDRO);
    run(true);
    expect(one(`SELECT count(*) FROM club_member`)).toBe(1);
    expect(one(`SELECT id FROM club_member`)).toBe(ANDRO);
  });

  it('waits while a game being played has the seed seat in it', () => {
    db.prepare(`INSERT INTO night VALUES ('live', 'Kaklebi', 'open', NULL, ?)`).run(HOST_ID);
    db.prepare(`INSERT INTO night_entry VALUES ('live', ?, NULL)`).run(HOST_ID);
    expect(db.prepare(SEED_SEAT_IN_PLAY).get(HOST_ID, HOST_ID, HOST_ID)).toBeDefined();
    db.prepare(`UPDATE night SET status = 'settled' WHERE session_id = 'live'`).run();
    expect(db.prepare(SEED_SEAT_IN_PLAY).get(HOST_ID, HOST_ID, HOST_ID)).toBeUndefined();
  });
});
