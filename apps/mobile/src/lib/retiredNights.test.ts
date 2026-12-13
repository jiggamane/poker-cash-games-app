import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { forgetRetiredNights, RETIRED_NIGHT_IDS, RETIRED_NIGHT_TABLES } from './retiredNights';

/**
 * B136 — the three nights deleted from the server on 13 December, forgotten on
 * the phone. Run against a real SQLite, because the difference between "those
 * three" and "every night" is one line of a WHERE clause.
 */

const ALL_TABLES = Object.values(RETIRED_NIGHT_TABLES).flat();
const KEPT = '1d3e06c7-2394-480b-bdc4-830f256c0ce3'; // 12 Dec, on the server

let db: DatabaseSync;
const runner = {
  runAsync: async (sql: string, ...params: string[]) => db.prepare(sql).run(...params),
};
const count = (table: string, id: string): number =>
  (db.prepare(`SELECT count(*) AS n FROM ${table} WHERE session_id = ?`).get(id) as { n: number }).n;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  for (const t of ALL_TABLES) db.exec(`CREATE TABLE ${t} (session_id TEXT NOT NULL)`);
  for (const t of ALL_TABLES) {
    for (const id of [...RETIRED_NIGHT_IDS, KEPT]) {
      db.prepare(`INSERT INTO ${t} VALUES (?)`).run(id);
    }
  }
});

const forgetAll = async (): Promise<void> => {
  for (const store of Object.keys(RETIRED_NIGHT_TABLES) as (keyof typeof RETIRED_NIGHT_TABLES)[]) {
    await forgetRetiredNights(runner, store);
  }
};

describe('nights deleted on the server', () => {
  it('are gone from every table that holds a night, the queue included', async () => {
    await forgetAll();
    for (const t of ALL_TABLES) {
      for (const id of RETIRED_NIGHT_IDS) expect(count(t, id), `${t} ${id}`).toBe(0);
    }
  });

  it('and nothing else is touched', async () => {
    await forgetAll();
    for (const t of ALL_TABLES) expect(count(t, KEPT), t).toBe(1);
  });

  it('a second launch finds nothing to do', async () => {
    await forgetAll();
    await expect(forgetAll()).resolves.toBeUndefined();
  });

  it('every table on the phone keyed by a night is on the list', () => {
    // A table added later that holds a night's rows and is not cleared here
    // would leave a retired night half-present.
    const dir = (f: string): string => fileURLToPath(new URL(f, import.meta.url).href);
    const keyed = new Set<string>();
    for (const f of ['./nightStore.ts', './hold.ts', './outboxStore.ts', './clubStore.ts']) {
      const src = readFileSync(dir(f), 'utf8');
      for (const m of src.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\);/g)) {
        if (/^\s*session_id\s/m.test(m[2])) keyed.add(m[1]);
      }
    }
    expect([...keyed].sort()).toEqual([...ALL_TABLES].sort());
  });
});
