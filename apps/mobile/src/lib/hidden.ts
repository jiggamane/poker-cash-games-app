/**
 * WHAT IS BUILT AND DELIBERATELY NOT REACHABLE.
 *
 * Owner, 4 December: "the ledger and the payments and their tracking — I'd
 * rather have this part hidden from the app at this stage, because that needs
 * more work."
 *
 * PAYMENTS TRACKING is `/payments` (Who pays whom: the transfers ticked off as
 * they are paid, `Left to move`, the status pill, Mark all as paid) and
 * `/nudge`, which only it opens. It had exactly one door — the bar on the
 * settled night — and this constant is what shuts it. Both routes, the
 * `transfer_payment` rows, their sync and `paymentProgress` are untouched, so
 * turning it back on is this one line.
 *
 * THE TRANSFER LIST ON `/settle-up` TOO — owner, the same evening: "hide the
 * transfer list on settle up too." That screen is still where a night is
 * closed, so it stays; what leaves it is the count of transfers, the list, and
 * the payment counts on its rounding sheet. The bar that leads to it from
 * Deductions reads `Settle up` instead of `See who pays whom`. The engine still
 * computes the transfers and the close still freezes them on the server.
 *
 * `scripts/ui-journeys.mjs` carries the same name and goes red if the bar
 * comes back while this is true.
 */
export const PAYMENTS_HIDDEN = true;

/**
 * THE GAME END, V3 — owner, 18 December, for that night's game.
 *
 * `design/explorations/game-end-audit/` is the audit and the board; v3 is the
 * flow it ended on, and every piece of it is one the app already drew:
 *
 *   · Deductions' score list is the settled night's own row (`SessionRow` over
 *     `settledRows`), so the fork, the piggy and a fronter's `−160 +1,400` read
 *     exactly as they will on `/settled`. Shown only once something comes off;
 *     until then the screen's existing note says nothing does.
 *   · The game figure on that row keeps the chips-out mark Deductions drew
 *     (on Deductions only; the settled night never had it, and at 360 it costs
 *     the settled list its eighth row).
 *   · Each rule opens as THE BILL does — a section label with its figure — and
 *     the edit is the share rows' pencil, after the figure.
 *   · Deductions closes the night itself, with Settle up's own bar and call.
 *     `/settle-up` stays: E5 (*It doesn't add up*) is on it, and so is the
 *     transfer list for the day `PAYMENTS_HIDDEN` comes off.
 *
 * False puts back the flow as it was on 17 December. `scripts/ui-journeys.mjs`
 * carries the same name and walks whichever flow this says.
 *
 * ⚠ Not covered by v3, and open on the board's Cases artboard: a spend with no
 * bill rule vanishes (G1); an unpaid bill reads as the holder's (G2); a rule
 * whose Collected by is unset, every bill rule made in the app, and a
 * non-player collector chosen after the night opened all stop the night
 * (G5–G7). Those are not new with v3.
 */
export const GAME_END_V3 = true;
