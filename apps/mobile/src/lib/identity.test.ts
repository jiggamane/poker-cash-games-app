import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * B122 — the phone remembered ONE claimed seat for every group and every
 * account. A second group's claim overwrote the first, and a host who also sat
 * in a friend's group had their own plan looked up under the friend's seat.
 */
const store = vi.hoisted(() => new Map<string, string>());
const user = vi.hoisted(() => ({ id: 'user-a' as string | null }));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
  },
}));
vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: user.id === null ? null : { user: { id: user.id } } } }),
    },
  },
}));

import { claimedSeatAmong, claimedSeats, forgetClaimedSeat, rememberClaimedSeat } from './identity';

beforeEach(() => {
  store.clear();
  user.id = 'user-a';
});

describe('the seats this phone claimed', () => {
  it('keeps a seat in each group — the second claim does not overwrite the first', async () => {
    await rememberClaimedSeat('seat-in-friends-group');
    await rememberClaimedSeat('seat-in-my-group');
    expect(await claimedSeatAmong(['host-row', 'seat-in-my-group'])).toBe('seat-in-my-group');
    expect(await claimedSeatAmong(['seat-in-friends-group', 'other'])).toBe('seat-in-friends-group');
  });

  it('answers nothing for a group this account has no seat in — the host’s own group', async () => {
    await rememberClaimedSeat('seat-in-friends-group');
    expect(await claimedSeatAmong(['host-row', 'someone-else'])).toBeNull();
  });

  it('belongs to the account that claimed it, not to whoever signs in next', async () => {
    await rememberClaimedSeat('seat-a');
    user.id = 'user-b';
    expect(await claimedSeats()).toEqual([]);
    user.id = null;
    expect(await claimedSeats()).toEqual([]);
  });

  it('reads the old single note once, into the account signed in', async () => {
    store.set('poker-club.claimed-player', 'old-seat');
    expect(await claimedSeats()).toEqual(['old-seat']);
    expect(store.has('poker-club.claimed-player')).toBe(false);
  });

  it('forgets one seat and keeps the rest', async () => {
    await rememberClaimedSeat('seat-1');
    await rememberClaimedSeat('seat-2');
    await forgetClaimedSeat('seat-1');
    expect(await claimedSeats()).toEqual(['seat-2']);
  });
});
