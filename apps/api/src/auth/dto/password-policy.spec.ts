import { isPasswordExpired, PASSWORD_MAX_AGE_DAYS } from './password-policy';

describe('CNIL 60-day password expiration policy', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

  it('uses 60 days as maximum password age', () => {
    expect(PASSWORD_MAX_AGE_DAYS).toBe(60);
  });

  it('returns false when passwordChangedAt is missing or under 60 days', () => {
    expect(isPasswordExpired(null, now)).toBe(false);
    expect(isPasswordExpired(undefined, now)).toBe(false);
    expect(isPasswordExpired(daysAgo(0), now)).toBe(false);
    expect(isPasswordExpired(daysAgo(59), now)).toBe(false);
  });

  it('returns true at or past 60 days', () => {
    expect(isPasswordExpired(daysAgo(60), now)).toBe(true);
    expect(isPasswordExpired(daysAgo(90), now)).toBe(true);
  });
});
