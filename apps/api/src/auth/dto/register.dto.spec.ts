import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RegisterDto } from './register.dto';

const valid = {
  email: '  Alice@Example.com ',
  username: 'alice_42',
  firstName: 'Alice',
  lastName: 'Liddell',
  password: 'Str0ng-Password!',
};

const errorsFor = (overrides: Partial<typeof valid>) =>
  validateSync(plainToInstance(RegisterDto, { ...valid, ...overrides })).map(
    (e) => e.property,
  );

describe('RegisterDto (CNIL password policy)', () => {
  it('accepts a compliant payload and normalizes the email', () => {
    const dto = plainToInstance(RegisterDto, valid);
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.email).toBe('alice@example.com');
  });

  it.each([
    ['too short', 'Sh0rt-Pass!'],
    ['no uppercase', 'str0ng-password!'],
    ['no lowercase', 'STR0NG-PASSWORD!'],
    ['no digit', 'Strong-Password!'],
    ['no symbol', 'Str0ngPassword12'],
  ])('rejects a password with %s', (_case, password) => {
    expect(errorsFor({ password })).toContain('password');
  });

  it.each(['ab', 'has space', 'é_accent', 'x'.repeat(31)])(
    'rejects the username %p',
    (username) => {
      expect(errorsFor({ username })).toContain('username');
    },
  );
});
