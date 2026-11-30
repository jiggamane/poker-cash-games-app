/**
 * B117. `Linking.createURL('/auth-callback')` in a standalone build returns
 * `pokerclub:///auth-callback` — three slashes, because the host is empty and
 * the path keeps its leading `/` (expo-linking 58, `createURL.js`). The
 * Supabase allow-list holds `pokerclub://auth-callback`, the redirect matches
 * nothing, and the auth server silently swaps in the Site URL
 * (`http://localhost:3000`): the mail is sent, the tap verifies and logs a
 * login, and the phone is sent to a port on itself.
 *
 * Collapsing the empty authority gives the two-slash form, which iOS and
 * expo-router open identically (`auth-callback` is read as the route). Any URL
 * with a real authority — `exp://u.expo.dev/…/--/auth-callback`, a dev
 * server's `exp://192.168…:8081/--/auth-callback` — is returned unchanged.
 *
 * Pure, no expo import, so `redirectUrl.test.ts` can hold it.
 */
export function collapseEmptyHost(url: string): string {
  return url.replace(/^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/\/+/, '$1://');
}
