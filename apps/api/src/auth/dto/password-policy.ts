// cnil policy bcrypt limit
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,72}$/;

export const PASSWORD_MESSAGE =
  'password must be 12-72 characters with a lowercase, an uppercase, a digit and a symbol';

export const PASSWORD_MAX_AGE_DAYS = 60;
const DAY_MS = 86_400_000;

export function isPasswordExpired(
  passwordChangedAt: Date | string | null | undefined,
  now = new Date(),
): boolean {
  if (!passwordChangedAt) return false;
  const changedMs = new Date(passwordChangedAt).getTime();
  if (Number.isNaN(changedMs)) return false;
  return now.getTime() - changedMs >= PASSWORD_MAX_AGE_DAYS * DAY_MS;
}
