import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));
import { confirmedOnServer } from './confirmElsewhere';

/**
 * B118 and B119: the account confirmed in a browser the app never heard from,
 * and the resend that went on "sending" to an address already confirmed. Both
 * turn on this one decision — is the server's user the account the phone is
 * waiting on — and both go wrong the same way if it says no when it should say
 * yes.
 */
describe('confirmedOnServer', () => {
  it('says yes once the server has the address confirmed — the 7 December state', () => {
    expect(confirmedOnServer({ is_anonymous: false, email: 'friend@yahoo.com' }, 'friend@yahoo.com')).toBe(true);
  });

  it('ignores case and stray spaces in what was typed', () => {
    expect(confirmedOnServer({ is_anonymous: false, email: 'Friend@Yahoo.com' }, ' friend@yahoo.com ')).toBe(true);
  });

  it('says no while the user is still anonymous — the link not opened yet', () => {
    expect(confirmedOnServer({ is_anonymous: true, email: '' }, 'friend@yahoo.com')).toBe(false);
  });

  it('says no for a different confirmed address', () => {
    expect(confirmedOnServer({ is_anonymous: false, email: 'someone@else.com' }, 'friend@yahoo.com')).toBe(false);
  });

  it('says no with nothing to compare', () => {
    expect(confirmedOnServer(null, 'friend@yahoo.com')).toBe(false);
    expect(confirmedOnServer({ is_anonymous: false, email: '' }, '')).toBe(false);
    expect(confirmedOnServer({ is_anonymous: false, email: undefined }, 'friend@yahoo.com')).toBe(false);
  });
});
