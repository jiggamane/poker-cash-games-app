/**
 * A seat's invite code — four characters since 13 December (owner: "change the
 * inv code format to 4 symbols"; `0036_four_character_invites.sql`). It was ten,
 * written as two groups of five, and every screen that draws or takes one reads
 * the length from here rather than from its own literal.
 *
 * The alphabet is 0007's: no I, L, O, U, 0 or 1, the six that get misheard.
 */
export const INVITE_CODE_LENGTH = 4;

/** What a person typed or pasted, as a code: upper case, letters and digits only, at most four. */
export const cleanInviteCode = (typed: string): string =>
  typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, INVITE_CODE_LENGTH);

/** Whether it is a whole code, ready to check. */
export const isWholeInviteCode = (code: string): boolean => code.length === INVITE_CODE_LENGTH;
