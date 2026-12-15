import { loginSchema, profileSchema, registerSchema } from './validation';

describe('loginSchema', () => {
  it('rejects an invalid email', () => {
    const result = loginSchema.safeParse({ email: 'not-an-email', password: 'x' });
    expect(result.success).toBe(false);
  });

  it('accepts a valid email and any non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'alice@example.com', password: 'old' }).success).toBe(true);
  });
});

describe('registerSchema (CNIL policy, same rules as the API)', () => {
  const valid = {
    firstName: 'Thomas',
    lastName: 'Dupont',
    username: 'thomas_gg',
    email: 'test@test.com',
    password: 'Str0ng-Password!',
    confirmPassword: 'Str0ng-Password!',
  };

  it('accepts valid registration data', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['too short', 'Sh0rt-Pass!'],
    ['without uppercase', 'str0ng-password!'],
    ['without digit', 'Strong-Password!'],
    ['without symbol', 'Str0ngPassword12'],
  ])('rejects a password %s', (_label, password) => {
    const result = registerSchema.safeParse({ ...valid, password, confirmPassword: password });
    expect(result.success).toBe(false);
  });

  it('rejects mismatched passwords on confirmPassword', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: 'Other-Passw0rd!' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toContain('confirmPassword');
  });

  it('rejects usernames the API would refuse', () => {
    expect(registerSchema.safeParse({ ...valid, username: 'has space' }).success).toBe(false);
  });
});

describe('profileSchema', () => {
  it('requires first and last names', () => {
    expect(profileSchema.safeParse({ firstName: '', lastName: 'D', username: 'abc' }).success).toBe(false);
  });
});
