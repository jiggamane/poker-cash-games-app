# App icon

**Chosen 1 December: RS8, "Paper poster".** A cream poker chip printed in two
inks out of register (a green plate under the ink one), "POKER CLUB" twice round
the rim with a star between, and the spade in an ink centre, on paper with grain.

The source is `scripts/app-icon.mjs`. It draws the icon and writes every file
the app ships into `apps/mobile/assets/`. Do not edit those PNGs by hand: change
the script and run it again.

```bash
NODE_PATH="$(npm root -g)" node scripts/app-icon.mjs
```

| File | Size | What it is |
|---|---|---|
| `icon.png` | 1024, opaque | iOS and the App Store. Full bleed; iOS rounds the corners itself. |
| `android-icon-foreground.png` | 512 | The chip alone, inside Android's 66-unit safe zone, so no launcher mask clips it. |
| `android-icon-background.png` | 512 | The cream paper with grain. `app.json`'s `adaptiveIcon.backgroundColor` is the same cream, `#F3F1EA`. |
| `android-icon-monochrome.png` | 432 | Android's themed icon, in one colour: the rim with the words cut out of it, and the spade. |
| `splash-icon.png` | 1024, transparent | The chip alone. Nothing uses it yet: the splash is still unconfigured (`docs/app-store-launch.md`, B4). |
| `favicon.png` | 48 | The whole icon with rounded corners, since a browser tab does not round them. |

## Decisions the drawing carries

- **The spade is the app's original outline, with a wider foot** ("Wider still":
  10.5 and 4.2 half-widths on the 100-unit square, up from 6.5 and 3). At
  home-screen size the original stem was too thin to read. A corrected outline,
  drawn to match the spade in standard typefaces, was tried and turned down.
- **The rim words are evenly spaced.** Each word is centred in an equal share of
  the circle and the star sits exactly between them, so the two gaps are the
  same whatever the words say.
- **The lettering is set in the app's own Libre Franklin ExtraBold**, loaded
  from `apps/mobile/assets/fonts`. The script stops rather than render the icon
  in a fallback font.
- **The rim words are texture on a phone, not text.** A 60 pt home-screen icon
  draws them at about 5 pt, against iOS's smallest text of 11 pt. They read in
  the App Store and on the large Settings icon, and nowhere else.
- **Green is the only colour**, as everywhere else in the app: the money colour,
  here as the second ink.

## Open

- **iOS dark and tinted icons are not shipped.** The options page drew a dark
  version on black and a tinted version in one colour. Adding them needs
  `ios.icon` with dark and tinted variants, and that has to be checked against
  SDK 58's own docs before it goes into `app.json` (`apps/mobile/AGENTS.md`).
- **Not yet seen on a phone.** Expo Go always shows its own icon, so this
  appears only in a standalone or TestFlight build.

## The options

`options.html` is the page the icon was chosen from: every direction tried, with
the full sets for the last four candidates (R6, C4a, RS5, RS8). It was published
as an artifact, and the file is the page's body without the document wrapper the
artifact viewer adds. It still opens in a browser.
