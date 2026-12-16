import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { MailService } from '../mail/mail.service';
import { toUserDto } from '../users/dto/user.mapper';
import { User } from '../users/user.entity';
import { BCRYPT_ROUNDS, UsersService } from '../users/users.service';
import { AuthResponseDto, TokensDto } from './dto/auth-response.dto';
import { RegisterDto } from './dto/register.dto';

type JwtPayload = { sub: string; username: string };

export type AuthUser = Pick<User, 'id' | 'username' | 'role'>;

// timing attack mitigation
const DUMMY_HASH = bcrypt.hashSync('timing-attack-mitigation', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async validateUser(email: string, pass: string): Promise<User | null> {
    const user = await this.usersService.findWithSecretsByEmail(email);
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        'Compte temporairement verrouillé suite à trop de tentatives. Réessaie dans quelques minutes.',
      );
    }
    const valid = await bcrypt.compare(pass, user?.password ?? DUMMY_HASH);
    if (!user || !user.isActive) return null;
    if (!valid) {
      const lockedUntil = await this.usersService.recordFailedLogin(user);
      if (lockedUntil) {
        throw new UnauthorizedException(
          'Compte temporairement verrouillé suite à trop de tentatives. Réessaie dans quelques minutes.',
        );
      }
      return null;
    }
    if ((user.failedLoginAttempts ?? 0) > 0 || user.lockedUntil) {
      await this.usersService.clearFailedLogins(user.id);
    }
    return user;
  }

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    await this.usersService.assertAvailable(dto.email, dto.username);
    const user = await this.usersService.create(dto);
    await this.usersService.sendVerificationEmail(user).catch(() => null);
    return this.authenticate(user);
  }

  async sendVerificationEmail(userId: string): Promise<void> {
    const user = await this.usersService.findById(userId);
    await this.usersService.sendVerificationEmail(user);
  }

  async verifyEmail(userId: string, code: string): Promise<void> {
    await this.usersService.verifyOtp(userId, code);
  }

  async login(user: User): Promise<AuthResponseDto> {
    await this.usersService.markLogin(user.id);
    return this.authenticate(user);
  }

  async refresh(refreshToken: string): Promise<TokensDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    // username may change
    const user = await this.usersService.findWithSecretsById(payload.sub);
    if (
      !user?.isActive ||
      !user.refreshTokenHash ||
      !this.sameHash(user.refreshTokenHash, this.hashToken(refreshToken))
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    await this.usersService.markLogin(user.id);
    return this.generateTokens(user);
  }

  async logout(userId: string): Promise<void> {
    await this.usersService.setRefreshTokenHash(userId, null);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.usersService.findWithSecretsByEmail(email);
    if (!user) return;
    const code = await this.usersService.generateOtp(user.id);
    await this.mail.sendOtp(user.email, code).catch(() => null);
  }

  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    await this.usersService.resetPasswordWithOtp(email, code, newPassword);
  }

  private async authenticate(user: User): Promise<AuthResponseDto> {
    const tokens = await this.generateTokens(user);
    return { user: toUserDto(user), ...tokens };
  }

  async generateTokens(
    user: Pick<User, 'id' | 'username'>,
  ): Promise<TokensDto> {
    const payload: JwtPayload = { sub: user.id, username: user.username };
    const accessToken = this.jwtService.sign(payload);
    // unique refresh token
    const refreshToken = this.jwtService.sign(payload, {
      jwtid: randomUUID(),
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN'),
    } as JwtSignOptions);
    await this.usersService.setRefreshTokenHash(
      user.id,
      this.hashToken(refreshToken),
    );
    return { access_token: accessToken, refresh_token: refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private sameHash(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }
}
