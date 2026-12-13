import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { DROP_DEMO_CAST, DROP_DEMO_CAST_ARGS, isDemoCast } from './demoCast';
import { HOST_ID } from './hostSeat';

/**
 * B141 — the demo night's cast off a real roster, against a real SQLite: what
 * stays is decided by one WHERE clause, and a wrong one deletes the host.
 */

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE club_member (club_id TEXT, id TEXT, name TEXT);
    CREATE TABLE night (session_id TEXT, seed_version INTEGER);
    CREATE TABLE night_player (session_id TEXT, id TEXT, name TEXT);
  `);
  const member = db.prepare(`INSERT INTO club_member VALUES ('club', ?, ?)`);
  member.run(HOST_ID, 'Andro');
  member.run('seed-dana', 'Dana');
  member.run('seed-lena', 'Lena');
  member.run('d5a7eb91-1c97-4c66-9d54-1a0604fc1504', 'Vahicka');
  // The sample night has the whole cast; a real night has Lena.
  db.exec(`INSERT INTO night VALUES ('sample', 3), ('real', NULL)`);
  const at = db.prepare(`INSERT INTO night_player VALUES (?, ?, ?)`);
  at.run('sample', 'seed-dana', 'Dana');
  at.run('sample', 'seed-lena', 'Lena');
  at.run('real', 'seed-lena', 'Lena');
});

const roster = (): string[] =>
  (db.prepare(`SELECT name FROM club_member ORDER BY name`).all() as Array<{ name: string }>).map(
    (r) => r.name,
  );

describe("the demo night's cast", () => {
  it('leaves the roster, except the host and anyone a real night has', () => {
    db.prepare(DROP_DEMO_CAST).run(...DROP_DEMO_CAST_ARGS);
    expect(roster()).toEqual(['Andro', 'Lena', 'Vahicka']);
  });

  it('a second launch finds nothing more to do', () => {
    db.prepare(DROP_DEMO_CAST).run(...DROP_DEMO_CAST_ARGS);
    db.prepare(DROP_DEMO_CAST).run(...DROP_DEMO_CAST_ARGS);
    expect(roster()).toEqual(['Andro', 'Lena', 'Vahicka']);
  });

  it('is the seed people and never the host', () => {
    expect(isDemoCast('seed-dana')).toBe(true);
    expect(isDemoCast(HOST_ID)).toBe(false);
    expect(isDemoCast('d5a7eb91-1c97-4c66-9d54-1a0604fc1504')).toBe(false);
  });
});
