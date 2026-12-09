import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * B119 — *Send another link* on an account already confirmed in a browser.
 * Before the fix this called `updateUser` with an address the user already
 * had: a 200 that sent nothing, and a sheet that said it had.
 */
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  refreshSession: vi.fn(),
  updateUser: vi.fn(),
  signInAnonymously: vi.fn(),
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({ supabase: { auth, rpc } }));

import { openAccount } from './plan';

const waiting = { data: { session: { user: { is_anonymous: true, new_email: 'friend@yahoo.com' } } } };

beforeEach(() => {
  Object.values(auth).forEach((f) => f.mockReset());
  auth.getSession.mockResolvedValue(waiting);
  auth.refreshSession.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  rpc.mockReset();
});

/** The server, by function name: each answers `{ data, error }`. */
function server(answers: Record<string, { data?: unknown; error?: { message: string } | null }>) {
  rpc.mockImplementation(async (name: string) => answers[name] ?? { data: null, error: null });
}

describe('openAccount, asked again for the address it is waiting on', () => {
  it('signs in instead of sending when the server has it confirmed — 7 December, 14:34', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { is_anonymous: false, email: 'friend@yahoo.com' } }, error: null });
    await expect(openAccount('friend@yahoo.com', null, 'pokerclub://auth-callback')).resolves.toBe('signed-in');
    expect(auth.refreshSession).toHaveBeenCalledOnce();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('sends the link again while the account is still unconfirmed', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { is_anonymous: true, email: '' } }, error: null });
    await expect(openAccount('friend@yahoo.com', null, 'pokerclub://auth-callback')).resolves.toBe('sent');
    expect(auth.updateUser).toHaveBeenCalledOnce();
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });
});

/**
 * B121 — a promo code on a repeat ask. It used to be neither checked nor
 * allowed to fail, so a typo ended on Free with nothing said.
 */
describe('openAccount, a promo code typed on a repeat ask', () => {
  beforeEach(() => {
    auth.getUser.mockResolvedValue({ data: { user: { is_anonymous: true, email: '' } }, error: null });
  });

  it('refuses a code that opens nothing, before anything is sent', async () => {
    server({ my_plan: { data: [{ plan: 'free', source: null, ends_at: null }] }, promo_code_opens: { data: false } });
    await expect(openAccount('friend@yahoo.com', 'TYPO', 'x')).rejects.toThrow();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('lets the code this account already spent through — the person is only sending the link again', async () => {
    server({
      my_plan: { data: [{ plan: 'full', source: 'promo', ends_at: null }] },
      redeem_promo_code: { error: { message: 'That code has already been used on this account.' } },
    });
    await expect(openAccount('friend@yahoo.com', 'FRIENDS', 'x')).resolves.toBe('sent');
  });

  it('lets a code through whose last use was this account’s own', async () => {
    server({
      my_plan: { data: [{ plan: 'full', source: 'promo', ends_at: null }] },
      redeem_promo_code: { error: { message: 'That code does not open anything.' } },
    });
    await expect(openAccount('friend@yahoo.com', 'FRIENDS', 'x')).resolves.toBe('sent');
  });

  it('still spends a code typed on the ask that finds the account confirmed', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { is_anonymous: false, email: 'friend@yahoo.com' } }, error: null });
    server({});
    await expect(openAccount('friend@yahoo.com', 'FRIENDS', 'x')).resolves.toBe('signed-in');
    expect(rpc).toHaveBeenCalledWith('redeem_promo_code', { code: 'FRIENDS' });
  });
});
