import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * B66's other half: the sign-in link must land on a screen that exists.
 *
 * `authRedirectUrl()` cannot be called from here — `expo-linking` needs a
 * running app to know whether it is inside Expo Go or a build, which is the
 * whole reason that function exists. What can be checked, and is the thing that
 * was actually wrong, is that the PATH it names has a route behind it.
 *
 * It did not, for as long as sign-in has existed. Supabase was being asked to
 * send the host to `/auth-callback`; `app/` had no such file; expo-router
 * answered with its *Unmatched Route* developer page. The session installed
 * underneath it — `_layout.tsx` reads the tokens off any URL — so the host was
 * signed in and looking at an error screen, which reads as a link that failed.
 *
 * Reading the source rather than importing it is deliberate. The fault is a
 * missing FILE, and a test that imported the screen would only prove the file
 * it imported compiles. This asserts the join: the path in the redirect, the
 * file in `app/`, and the registration in the layout are three places naming
 * one route, and nothing else in the repo makes them agree.
 */

/*
 * `new URL(rel, import.meta.url)` is the tidier spelling and does not typecheck
 * here: this workspace has React Native's DOM-flavoured `URL` in scope, and
 * `fileURLToPath` wants node's. Paths, then.
 */
const here = dirname(fileURLToPath(import.meta.url));
const at = (rel: string) => join(here, rel);
const read = (rel: string) => readFileSync(at(rel), 'utf8');

/** The path `Linking.createURL` is asked for, straight out of the source. */
function redirectPath(): string {
  const src = read('./authLink.ts');
  const found = /Linking\.createURL\(\s*'([^']+)'\s*\)/.exec(src);
  if (found === null) throw new Error('authLink.ts no longer builds the redirect with createURL');
  return found[1] as string;
}

describe('where the sign-in email sends the host', () => {
  it('is a route with a screen file behind it', () => {
    const route = redirectPath().replace(/^\//, '');
    const screen = at(`../../app/${route}.tsx`);
    expect(existsSync(screen), `${route}.tsx is missing — the link lands on Unmatched Route`).toBe(
      true,
    );
  });

  it('is registered in the stack, so it is presented rather than defaulted', () => {
    const route = redirectPath().replace(/^\//, '');
    expect(read('../../app/_layout.tsx')).toContain(`<Stack.Screen name="${route}"`);
  });

  /*
   * Not a style rule — the reason the button in the email was blank. Go's
   * html/template refuses to emit an href whose scheme it does not recognise
   * and writes `#ZgotmplZ` in its place, so a deep link is safe as a `redirect_to`
   * PARAMETER of an https confirmation URL and is not safe as the href itself.
   * `Linking.createURL` returns `exp://` in Expo Go and `pokerclub://` in a
   * build, and hardcoding either one here is what put a custom scheme where the
   * template could reach it. See docs/email-templates/magic-link.html.
   */
  it('is built by createURL rather than hardcoded to a scheme', () => {
    const src = read('./authLink.ts');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/'(?:pokerclub|exp):\/\//);
  });

  /*
   * B86. The allow-list is a dashboard setting no check in this repository can
   * read, and the auth server reports an unlisted redirect as success — so the
   * sheet printing its own address is the whole of the diagnosis when this
   * fails. It printed it `if (__DEV__)`: on the one build where the address is
   * already in the terminal behind you, and nowhere on a published Expo Go
   * update, whose `u.expo.dev` redirect nobody reconstructs from memory.
   *
   * Source, not a render, for `authLink.test.ts`'s own reason above: the fault
   * is a condition on a screen with no test of its own, and this is the join
   * between the address and the place a host can read it.
   */
  /*
   * B88, AS IT STANDS SINCE 8 DECEMBER. The sheet once asked for six digits
   * the mail never carried, because `{{ .Token }}` reaches the mail only from
   * a template pasted into the dashboard, and nobody had. The code is back
   * (`signInCode.ts`, after the 7 December incident) — and the fault this test
   * holds is the same DEPENDENCY: a field drawn while the mail has no code.
   *
   * Nothing here can read the dashboard, so the join is a switch a person
   * flips: the field draws only under `CODE_IN_EMAIL`, and both templates in
   * this repository — the ones that person pastes — carry the token. Source
   * rather than a render, for this file's reason above.
   */
  it('draws the code field only behind CODE_IN_EMAIL — B88', () => {
    const src = read('../../app/sign-in.tsx');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const field = code.indexOf('keyboardType="number-pad"');
    expect(field, 'the code field has gone from the sign-in sheet').not.toBe(-1);
    const gate = code.lastIndexOf('CODE_IN_EMAIL ?', field);
    expect(gate, 'the code field is drawn without the CODE_IN_EMAIL switch — B88').not.toBe(-1);
    expect(code.slice(gate, field), 'the field is outside the switch’s first branch').not.toMatch(/\) : \(/);
  });

  it('keeps the code AND the confirmation URL as text in both templates', () => {
    for (const file of ['magic-link.html', 'change-email.html']) {
      const mail = read(`../../../../docs/email-templates/${file}`);
      const body = mail.slice(mail.indexOf('-->') + 3);
      /* The field asks for this; a template without it is B88. */
      expect(body, `${file} no longer carries the code — B88`).toMatch(/\{\{ \.Token \}\}/);
      /* Twice: the button's href, and written out — the fallback for a build with no field. */
      const written = body.match(/\{\{ \.ConfirmationURL \}\}/g) ?? [];
      expect(written.length, `${file} no longer prints its address as text`).toBeGreaterThanOrEqual(2);
    }
  });

  /*
   * REVERSED 30 NOVEMBER, by the owner: every sign-in screen shows only what a
   * person needs to act. B86 put this line on every build because the build
   * that reached a phone was an Expo Go publish whose redirect nobody could
   * reconstruct. The app reaches phones through TestFlight now, its redirect is
   * the fixed `pokerclub://auth-callback`, and that was checked against the
   * live allow-list on 29 November (`docs/testflight.md`). So: development only.
   */
  it('is printed on the sign-in sheet in development builds only', () => {
    const src = read('../../app/sign-in.tsx');
    const start = src.indexOf('function RedirectNote(');
    expect(start, 'sign-in.tsx no longer has a RedirectNote to print the address').not.toBe(-1);

    const body = src
      .slice(start, src.indexOf('\n}', start))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');

    expect(body, 'the redirect line is developer text — shown in dev builds only (30 November)').toContain('__DEV__');
    /* And it still says nothing when there is no server to be allow-listed by. */
    expect(body).toContain("url === ''");
  });
});
