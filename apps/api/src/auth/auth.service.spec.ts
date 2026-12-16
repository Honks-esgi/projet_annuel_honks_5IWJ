import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';
import { makeUser, UID1 } from '../test/fixtures';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: Record<string, jest.Mock>;
  let mailService: { sendOtp: jest.Mock };
  let jwtService: { sign: jest.Mock; verifyAsync: jest.Mock };

  beforeEach(async () => {
    usersService = {
      findWithSecretsByUsername: jest.fn(),
      findWithSecretsByEmail: jest.fn(),
      findWithSecretsById: jest.fn(),
      assertAvailable: jest.fn().mockResolvedValue(undefined),
      create: jest.fn(),
      setRefreshTokenHash: jest.fn().mockResolvedValue(undefined),
      markLogin: jest.fn().mockResolvedValue(undefined),
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      generateOtp: jest.fn(),
      resetPasswordWithOtp: jest.fn(),
      recordFailedLogin: jest.fn().mockResolvedValue(null),
      clearFailedLogins: jest.fn().mockResolvedValue(undefined),
    };
    mailService = { sendOtp: jest.fn().mockResolvedValue(undefined) };
    jwtService = {
      sign: jest.fn().mockReturnValue('signed.jwt.token'),
      verifyAsync: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: MailService, useValue: mailService },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { getOrThrow: jest.fn().mockReturnValue('secret') },
        },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  describe('validateUser', () => {
    it('returns null when the user does not exist', async () => {
      usersService.findWithSecretsByEmail.mockResolvedValue(null);
      await expect(
        service.validateUser('ghost@example.com', 'x'),
      ).resolves.toBeNull();
    });

    it('returns null when the password is wrong', async () => {
      const password = await bcrypt.hash('Right-Password-1!', 4);
      usersService.findWithSecretsByEmail.mockResolvedValue(
        makeUser({ password }),
      );
      await expect(
        service.validateUser('alice@example.com', 'Wrong-Password-1!'),
      ).resolves.toBeNull();
    });

    it('returns null when the account is deactivated', async () => {
      const password = await bcrypt.hash('Right-Password-1!', 4);
      usersService.findWithSecretsByEmail.mockResolvedValue(
        makeUser({ password, isActive: false }),
      );
      await expect(
        service.validateUser('alice@example.com', 'Right-Password-1!'),
      ).resolves.toBeNull();
    });

    it('returns the user when credentials are valid', async () => {
      const password = await bcrypt.hash('Right-Password-1!', 4);
      usersService.findWithSecretsByEmail.mockResolvedValue(
        makeUser({ password }),
      );
      await expect(
        service.validateUser('alice@example.com', 'Right-Password-1!'),
      ).resolves.toMatchObject({ id: UID1 });
    });

    it('looks up by email, not username', async () => {
      usersService.findWithSecretsByEmail.mockResolvedValue(null);
      await service.validateUser('alice@example.com', 'any');
      expect(usersService.findWithSecretsByEmail).toHaveBeenCalledWith(
        'alice@example.com',
      );
      expect(usersService.findWithSecretsByUsername).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    it('propagates the conflict when email or username is taken', async () => {
      usersService.assertAvailable.mockRejectedValue(
        new ConflictException('Username already taken'),
      );
      await expect(
        service.register({
          email: 'a@b.fr',
          username: 'alice',
          firstName: 'A',
          lastName: 'L',
          password: 'Str0ng-Password!',
        }),
      ).rejects.toThrow(ConflictException);
      expect(usersService.create).not.toHaveBeenCalled();
    });

    it('returns the public profile and tokens', async () => {
      usersService.create.mockResolvedValue(makeUser());
      const res = await service.register({
        email: 'alice@example.com',
        username: 'alice',
        firstName: 'Alice',
        lastName: 'Liddell',
        password: 'Str0ng-Password!',
      });
      expect(res).toMatchObject({
        access_token: 'signed.jwt.token',
        refresh_token: 'signed.jwt.token',
        user: { id: UID1, username: 'alice' },
      });
    });
  });

  describe('login', () => {
    it('never returns password or refresh token hash', async () => {
      const res = await service.login(
        makeUser({ password: '$2b$secret', refreshTokenHash: 'deadbeef' }),
      );
      const json = JSON.parse(JSON.stringify(res)) as {
        user: Record<string, unknown>;
      };
      expect(json.user).not.toHaveProperty('password');
      expect(json.user).not.toHaveProperty('refreshTokenHash');
      expect(json.user).not.toHaveProperty('isActive');
    });

    it('records the login date and stores the hashed refresh token', async () => {
      await service.login(makeUser());
      expect(usersService.markLogin).toHaveBeenCalledWith(UID1);
      expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(
        UID1,
        sha256('signed.jwt.token'),
      );
    });
  });

  describe('refresh', () => {
    it('rejects an invalid signature', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('bad'));
      await expect(service.refresh('x')).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a refresh token that was rotated away', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: UID1,
        username: 'alice',
      });
      usersService.findWithSecretsById.mockResolvedValue(
        makeUser({ refreshTokenHash: sha256('another.token') }),
      );
      await expect(service.refresh('old.token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects when the user logged out (no stored hash)', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: UID1,
        username: 'alice',
      });
      usersService.findWithSecretsById.mockResolvedValue(makeUser());
      await expect(service.refresh('t')).rejects.toThrow(UnauthorizedException);
    });

    it('looks the user up by id (works after a username change)', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: UID1, username: 'old' });
      usersService.findWithSecretsById.mockResolvedValue(
        makeUser({ username: 'new', refreshTokenHash: sha256('current') }),
      );
      await expect(service.refresh('current')).resolves.toHaveProperty(
        'access_token',
      );
      expect(usersService.findWithSecretsById).toHaveBeenCalledWith(UID1);
    });
  });

  it('logout clears the stored refresh token hash', async () => {
    await service.logout(UID1);
    expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(UID1, null);
  });

  describe('forgotPassword', () => {
    it('sends OTP when email exists', async () => {
      usersService.findWithSecretsByEmail.mockResolvedValue(makeUser());
      usersService.generateOtp.mockResolvedValue('123456');
      await service.forgotPassword('alice@example.com');
      expect(usersService.generateOtp).toHaveBeenCalledWith(UID1);
      expect(mailService.sendOtp).toHaveBeenCalledWith(
        expect.any(String),
        '123456',
      );
    });

    it('does nothing silently when email not found', async () => {
      usersService.findWithSecretsByEmail.mockResolvedValue(null);
      await service.forgotPassword('unknown@example.com');
      expect(mailService.sendOtp).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('delegates to resetPasswordWithOtp', async () => {
      usersService.resetPasswordWithOtp.mockResolvedValue(undefined);
      await service.resetPassword('alice@example.com', '123456', 'NewPass1!');
      expect(usersService.resetPasswordWithOtp).toHaveBeenCalledWith(
        'alice@example.com',
        '123456',
        'NewPass1!',
      );
    });
  });
});
