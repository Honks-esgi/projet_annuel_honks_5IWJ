import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { MailService } from '../mail/mail.service';
import { makeUser } from '../test/fixtures';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('CNIL & RGPD compliance', () => {
  it('blocks login when account is locked and records failed attempts', async () => {
    const lockedUser = makeUser({
      lockedUntil: new Date(Date.now() + 10 * 60_000),
    });
    const findWithSecretsByEmail = jest.fn().mockResolvedValue(lockedUser);
    const recordFailedLogin = jest.fn();
    const clearFailedLogins = jest.fn();
    const usersService = {
      findWithSecretsByEmail,
      recordFailedLogin,
      clearFailedLogins,
    } as unknown as UsersService;

    const auth = new AuthService(
      usersService,
      new JwtService({ secret: 'secret-12345678901234' }),
      { getOrThrow: () => 'secret-12345678901234' } as unknown as ConfigService,
      {} as MailService,
    );

    await expect(
      auth.validateUser('alice@example.com', 'wrong'),
    ).rejects.toThrow(UnauthorizedException);

    const hash = await bcrypt.hash('ValidPass123!', 4);
    const activeUser = makeUser({ password: hash, failedLoginAttempts: 4 });
    findWithSecretsByEmail.mockResolvedValue(activeUser);
    recordFailedLogin.mockResolvedValue(new Date(Date.now() + 15 * 60_000));

    await expect(
      auth.validateUser('alice@example.com', 'WrongPass123!'),
    ).rejects.toThrow(UnauthorizedException);
    expect(recordFailedLogin).toHaveBeenCalledWith(activeUser);
  });
});
