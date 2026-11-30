import { describe, expect, it } from 'vitest';
import { collapseEmptyHost } from './redirectUrl';

/* B117: the build asked Supabase for `pokerclub:///auth-callback`, which is
   not on the allow-list, and every sign-in link went to localhost:3000. */
describe('the sign-in redirect a build asks for', () => {
  it('is the two-slash form on the allow-list, not the triple-slash createURL gives', () => {
    expect(collapseEmptyHost('pokerclub:///auth-callback')).toBe('pokerclub://auth-callback');
  });

  it('leaves an address that already has a host alone', () => {
    for (const url of [
      'pokerclub://auth-callback',
      'exp://u.expo.dev/938b4629-9a41-4ddf-bcd8-86bb4e4696b3/--/auth-callback',
      'exp://192.168.0.107:8081/--/auth-callback',
      'http://localhost:8081/auth-callback',
    ]) {
      expect(collapseEmptyHost(url)).toBe(url);
    }
  });
});
