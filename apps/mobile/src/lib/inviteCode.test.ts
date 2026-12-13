import { describe, expect, it } from 'vitest';
import { cleanInviteCode, INVITE_CODE_LENGTH, isWholeInviteCode } from './inviteCode';

describe('the invite code, as typed', () => {
  it('is four characters', () => {
    expect(INVITE_CODE_LENGTH).toBe(4);
  });

  it('takes a pasted code with the spaces and the lower case a message leaves', () => {
    expect(cleanInviteCode('  k7m4 ')).toBe('K7M4');
    expect(cleanInviteCode('K7-M4')).toBe('K7M4');
  });

  it('never holds more than a code', () => {
    expect(cleanInviteCode('K7M4XP29QT')).toBe('K7M4');
  });

  it('is ready to check at four, and not before', () => {
    expect(isWholeInviteCode('K7M')).toBe(false);
    expect(isWholeInviteCode('K7M4')).toBe(true);
  });
});
