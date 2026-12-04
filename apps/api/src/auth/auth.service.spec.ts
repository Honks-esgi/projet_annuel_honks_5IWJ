import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UsersService } from 'src/users/users.service';
import { AuthService } from './auth.service';

const uid = 'aaaaaaaa-0000-4000-a000-000000000001';

const makeUser = (overrides = {}) => ({
  id: uid,
  username: 'alice',
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Liddell',
  password: '$2b$10$hashedpassword',
  refreshTokenHash: null,
  ...overrides,
});

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    findByUsername: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    setRefreshTokenHash: jest.Mock;
  };
  let jwtService: { sign: jest.Mock; verifyAsync: jest.Mock };
  let configService: { getOrThrow: jest.Mock };

  beforeEach(async () => {
    usersService = {
      findByUsername: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      setRefreshTokenHash: jest.fn().mockResolvedValue(undefined),
    };
    jwtService = {
      sign: jest.fn().mockReturnValue('token'),
      verifyAsync: jest.fn(),
    };
    configService = {
      getOrThrow: jest.fn().mockReturnValue('secret'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('validateUser', () => {
    it('returns null when user not found', async () => {
      usersService.findByUsername.mockResolvedValue(null);
      const result = await service.validateUser('alice', 'pass');
      expect(result).toBeNull();
    });

    it('returns null when password invalid', async () => {
      usersService.findByUsername.mockResolvedValue(
        makeUser({ password: '$2b$10$wronghash' }),
      );
      const result = await service.validateUser('alice', 'wrongpass');
      expect(result).toBeNull();
    });
  });

  describe('register', () => {
    it('throws ConflictException when username taken', async () => {
      usersService.findByUsername.mockResolvedValue(makeUser());
      await expect(
        service.register({
          email: 'a@b.com',
          username: 'alice',
          firstName: 'A',
          lastName: 'B',
          password: 'pass1234',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates user and returns user with tokens', async () => {
      usersService.findByUsername.mockResolvedValue(null);
      usersService.create.mockResolvedValue(makeUser());
      usersService.findById.mockResolvedValue(makeUser());
      const result = await service.register({
        email: 'alice@example.com',
        username: 'alice',
        firstName: 'Alice',
        lastName: 'Liddell',
        password: 'password123',
      });
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('access_token');
      expect(result).toHaveProperty('refresh_token');
      expect(usersService.create).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('returns user and tokens', async () => {
      const result = await service.login(makeUser() as never);
      expect(result).toHaveProperty('access_token');
      expect(result).toHaveProperty('refresh_token');
      expect(result).toHaveProperty('user');
    });
  });

  describe('refresh', () => {
    it('throws UnauthorizedException on invalid token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('expired'));
      await expect(service.refresh('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when hash mismatch', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: uid, username: 'alice' });
      usersService.findByUsername.mockResolvedValue(
        makeUser({ refreshTokenHash: 'different-hash' }),
      );
      await expect(service.refresh('valid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('clears refresh token hash', async () => {
      await service.logout(uid);
      expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(uid, null);
    });
  });
});
