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
