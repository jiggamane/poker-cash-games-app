# Groups on Home — an exploration

**Not a handoff and not the app.** Owner, 2 December: Sessions and My stats
should read across every group the reader is in, with their own filter to narrow
to one; an admin must still be able to pull up one group's games; and the groups
should sit in the open on Home where the single *The group* tile is today —
loose while there are two or three, gathered and opened on tap past that.

- `screens.mjs` — nine frames (second pass, same day: the shapes on Home are kept, groups are added tiles up to three and a title selector past that), drawn with `../full-board/kit.mjs`, so the look is
  the approved one. Every string that is not the app's is in a frame's `flags`.
- `build.mjs` — the review page, `index.html`.
- Check a change with `node ../full-board/preview.mjs ../groups-on-home/screens.mjs out.png`
  from `full-board/`; it prints `OVERFLOW` for anything that does not fit.

It **replaces the title switcher** of `docs/ux-account-groups-settings.md` § 3.3
if the owner takes it: there is no current group to switch. Nothing in the app
or in that plan has been changed on the strength of this; the open decisions
are listed at the foot of the page.
