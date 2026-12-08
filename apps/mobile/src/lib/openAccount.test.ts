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
vi.mock('./supabase', () => ({ supabase: { auth, rpc: vi.fn() } }));

import { openAccount } from './plan';

const waiting = { data: { session: { user: { is_anonymous: true, new_email: 'friend@yahoo.com' } } } };

beforeEach(() => {
  Object.values(auth).forEach((f) => f.mockReset());
  auth.getSession.mockResolvedValue(waiting);
  auth.refreshSession.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ error: null });
});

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
