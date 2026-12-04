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
 * WHAT IT DOES NOT HIDE: the transfer list on `/settle-up`. That screen is
 * where a night is closed, and the list is the settlement itself, not the
 * tracking of it. Whether it goes too is the owner's to say.
 *
 * `scripts/ui-journeys.mjs` carries the same name and goes red if the bar
 * comes back while this is true.
 */
export const PAYMENTS_HIDDEN = true;
