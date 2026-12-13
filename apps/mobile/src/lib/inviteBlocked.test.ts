import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({
  isNoAnswer: (e: unknown) => /network request failed/i.test(String((e as Error)?.message ?? e)),
}));

import { badgeFor, causeOf, inviteeName } from './inviteBlocked';

describe('B135 — the invite sheet says OFFLINE only when it is', () => {
  it('a request with no answer is offline, and wears the pill', () => {
    const cause = causeOf(new Error('Network request failed'));
    expect(cause).toBe('offline');
    expect(badgeFor(cause)).toBe('Offline');
  });

  it('a refusal, a missing seat or signed out is not', () => {
    expect(causeOf(new Error('permission denied'))).toBe('other');
    expect(badgeFor('other')).toBeUndefined();
  });

  it('names a roster member who is not playing tonight', () => {
    const roster = [{ id: 'p1', name: 'Vahicka' }];
    expect(inviteeName(undefined, roster, 'p1')).toBe('Vahicka');
    expect(inviteeName('Lena', roster, 'p1')).toBe('Lena');
    expect(inviteeName(undefined, roster, 'p9')).toBe('Someone');
  });
});
