import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * B122 — the phone remembered ONE claimed seat for every group and every
 * account. A second group's claim overwrote the first, and a host who also sat
 * in a friend's group had their own plan looked up under the friend's seat.
 */
const store = vi.hoisted(() => new Map<string, string>());
const user = vi.hoisted(() => ({ id: 'user-a' as string | null, anonymous: false }));
const rpc = vi.hoisted(() => vi.fn());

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
      getSession: async () => ({
        data: { session: user.id === null ? null : { user: { id: user.id, is_anonymous: user.anonymous } } },
      }),
    },
    rpc,
  },
}));

import {
  claimedSeatAmong,
  claimedSeats,
  finishSeatMove,
  forgetClaimedSeat,
  prepareSeatMove,
  rememberClaimedSeat,
  syncSeatsFromServer,
} from './identity';

beforeEach(() => {
  store.clear();
  user.id = 'user-a';
  user.anonymous = false;
  rpc.mockReset();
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

/** B126: the server's list of this account's seats replaces the phone's note. */
describe('syncSeatsFromServer', () => {
  it('finds a claim whose reply was lost, and drops a seat a host reset', async () => {
    await rememberClaimedSeat('reset-by-host');
    rpc.mockResolvedValue({ data: [{ book_id: 'b', player_id: 'claimed-in-a-tunnel' }], error: null });
    expect(await syncSeatsFromServer()).toEqual(['claimed-in-a-tunnel']);
    expect(await claimedSeats()).toEqual(['claimed-in-a-tunnel']);
  });

  it('leaves the note alone when the server cannot say', async () => {
    await rememberClaimedSeat('mine');
    rpc.mockResolvedValue({ data: null, error: { message: 'function my_seats() does not exist' } });
    expect(await syncSeatsFromServer()).toBeNull();
    expect(await claimedSeats()).toEqual(['mine']);
  });
});

/** B127: a seat claimed signed out follows the phone into an existing account. */
describe('the seat move', () => {
  it('takes a ticket while anonymous and spends it once signed in as another account', async () => {
    user.id = 'anon-key';
    user.anonymous = true;
    rpc.mockResolvedValueOnce({ data: 'TICKET', error: null });
    await prepareSeatMove();
    expect(rpc).toHaveBeenLastCalledWith('seat_move_ticket');

    user.id = 'account-b';
    user.anonymous = false;
    rpc.mockResolvedValueOnce({ data: [{ book_id: 'b', player_id: 'seat-1' }], error: null }); // adopt_seats
    rpc.mockResolvedValueOnce({ data: [{ book_id: 'b', player_id: 'seat-1' }], error: null }); // my_seats
    await finishSeatMove();
    expect(rpc).toHaveBeenCalledWith('adopt_seats', { ticket: 'TICKET' });
    expect(await claimedSeats()).toEqual(['seat-1']);
    expect(store.has('poker-club.seat-move')).toBe(false);
  });

  it('keeps the ticket when spending it fails, for the next try', async () => {
    store.set('poker-club.seat-move', JSON.stringify({ token: 'T', from: 'anon-key' }));
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Network request failed' } });
    await finishSeatMove();
    expect(store.has('poker-club.seat-move')).toBe(true);
  });

  it('moves nothing when the account opened was the same key', async () => {
    store.set('poker-club.seat-move', JSON.stringify({ token: 'T', from: 'user-a' }));
    await finishSeatMove();
    expect(rpc).not.toHaveBeenCalled();
    expect(store.has('poker-club.seat-move')).toBe(false);
  });
});
