import { describe, expect, it } from 'vitest';
import { CODE_MAX, codeIsComplete, codeTypeFor, explainCodeFailure, normaliseCode } from './signInCode';

describe('normaliseCode', () => {
  it('keeps the digits of a code typed with spaces, a dash and a trailing autofill space', () => {
    expect(normaliseCode('123 456 ')).toBe('123456');
    expect(normaliseCode('123-456')).toBe('123456');
  });

  it('caps at the longest code Supabase can issue', () => {
    expect(normaliseCode('12345678901234')).toHaveLength(CODE_MAX);
  });
});

describe('codeIsComplete', () => {
  it('wants six digits at least, and takes the longer codes a project can be set to', () => {
    expect(codeIsComplete('12345')).toBe(false);
    expect(codeIsComplete('123456')).toBe(true);
    expect(codeIsComplete('12345678')).toBe(true);
  });
});

describe('codeTypeFor', () => {
  it('verifies a new account as the email change it is, and a sign-in as an email code', () => {
    /* 7 December: the friend's mail was an email_change. Sent as `email`, the right digits are refused. */
    expect(codeTypeFor('account')).toBe('email_change');
    expect(codeTypeFor('link')).toBe('email');
  });
});

describe('explainCodeFailure', () => {
  it('never tells a throttled person to send another email', () => {
    expect(explainCodeFailure(new Error('Request rate limit reached'))).not.toMatch(/send yourself another/);
  });

  it('names both cures for "expired or invalid"', () => {
    expect(explainCodeFailure(new Error('Token has expired or is invalid'))).toMatch(/newest email/);
  });

  it('says no signal is no signal', () => {
    expect(explainCodeFailure(new Error('Network request failed'))).toMatch(/No answer/);
  });

  it('never shows Supabase’s own words', () => {
    expect(explainCodeFailure(new Error('weird internal thing'))).not.toMatch(/weird/);
  });
});
