# TestFlight — getting the iPhone app to testers

The repository side is `.github/workflows/testflight.yml` (**Actions → Put the
app in TestFlight → Run workflow**). It runs `npm run check`, builds the app on
Expo's macOS machines and submits it to App Store Connect. No Mac needed.

Three things only the owner can do, because they are signing in to Apple.
Steps 1 and 2 happen once; step 3 is every build.

## 1 · App Store Connect (browser, once)

1. <https://appstoreconnect.apple.com> → **Apps → + → New App**.
   - Platform iOS · Name *The Poker Club* (if taken, pick the fallback —
     `app-store-launch.md` A8) · Language English · Bundle ID
     **`com.pokercashapp.app`** · SKU anything, e.g. `pokerclub`.
   - If the bundle ID is not in the list, register it first at
     <https://developer.apple.com/account/resources/identifiers/add/bundleId>
     (App IDs → App → explicit `com.pokercashapp.app`). `com.pokerclub.app` is taken by another developer — Apple refuses it as "not valid".

**Done 12 November**: the app is *Poker cash game app* (the store name; the
phone still says *The Poker Club*), Apple ID **6833707714**, which is
`submit.production.ios.ascAppId` in `apps/mobile/eas.json`. A new app record
means changing that number.

The secrets `EXPO_TOKEN`, `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY` are the ones `expo-go.yml` already uses; nothing
new there.

## 2 · Signing credentials on expo.dev (a computer, once, ~5 minutes)

**Done 12 November** from the owner's Mac: distribution certificate
`19426AE7…` and App Store profile `Y2W7V5GVMA`, both expiring 12 November 2027,
and the EAS Submit API key `Y6UPZG3324`, all on team `5N7J83R83X` (an
individual account). Redo this section when the certificate expires. If the
Expo login is refused, log in with the email address rather than the
`decusgames` username.

EAS will not create an Apple distribution certificate without a person signed
in to Apple, so this one step is interactive. Any computer with Node 22 —
Windows and Linux are fine:

```bash
git clone https://github.com/jiggamane/poker-cash-games-app && cd poker-cash-games-app && npm ci
```

```bash
cd apps/mobile && EAS_PROJECT=build npx eas-cli@latest credentials -p ios
```

Log in to Expo as **decusgames** when asked, choose the **production** profile,
log in with the Apple ID of the developer account (2FA code on your phone), and
then:

- **Build Credentials → All: Set up all the required credentials** — creates the
  distribution certificate and the App Store provisioning profile.
- **App Store Connect: Manage your API Key → Set up your project to use an API
  Key for EAS Submit** — let it generate one.

Both are stored on expo.dev; the workflow reuses them from then on. A
certificate lasts a year.

## 3 · Build (phone or browser, every time)

GitHub → **Actions → Put the app in TestFlight → Run workflow**. About 15–25
minutes. When green, Apple processes the build for another 5–30 minutes, then:

- **Internal testers** (up to 100 people on your App Store Connect team, no
  review): App Store Connect → Users and Access → add them, then TestFlight →
  Internal Testing → + group → add testers and the build.
- **External testers** (anyone, by email or a **public link**): TestFlight →
  External Testing → + group → add the build. The first build of each version
  goes through Beta App Review (about a day), which asks for a sign-in for the
  reviewer — the same open question as `app-store-launch.md` A4/D3.

Testers install the **TestFlight** app from the App Store and accept the
invite or open the link.

Build numbers increment on Expo's side (`appVersionSource: remote`), so every
run is a new TestFlight build of version 0.1.0 without touching the repo.

## External testing — submitted 29 November

External group **App friends**; build 4 sent to Beta App Review on 29 November.
Both older groups, *Team (Expo)* and *test group*, are internal.

What was entered, so the next submission is a copy rather than a rewrite:

- **Sign-in required: unticked.** The app is fully usable signed out (a night,
  the demo night, the calculator), so the reviewer needs no account. If Apple
  ever asks for one, the answer is `app-store-launch.md` D3 — a review-only
  account made on the server, nothing in the app.
- **Privacy Policy URL:** `https://jiggamane.github.io/poker-cash-games-app/privacy.html`.
- **What to Test** (per build — paste again on each new one):
  > Run a night: seat players, record buy-ins and rebuys, count the chips at the
  > end, and settle. Check that the figures and the "who pays whom" list are
  > right, and tell us about anything confusing or cut off on your phone.
- **Review Notes:** that it is a scorekeeper for a private home game — no money
  moves through it, no bets, no stakes, no payments; no sign-in needed; first
  launch opens on an example night; the calculator under Tools is hand odds as
  a learning aid.

**When it is approved:** App friends → turn on **Public Link** with a tester
limit, and **Automatically distribute builds**, then send the link. Friends get a
Full plan with the promo code at sign-in, and `pokerclub://auth-callback` is on Supabase's
Redirect URLs (checked 29 November: a dead token sent with it as `redirect_to`
comes back to it; an unlisted one falls back to `http://localhost:3000`).

## Known gaps in these builds

Fine for friends, not yet for a public link — `app-store-launch.md` §2 has the
full list. The ones a tester will notice: the seeded demo night on first launch
(A7), the default Expo splash (B4), and `pokerclub://auth-callback` must be on
the Supabase redirect allow-list or magic-link sign-in returns to the wrong
place (B2).
