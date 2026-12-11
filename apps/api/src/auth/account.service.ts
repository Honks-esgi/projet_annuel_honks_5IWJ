import { Injectable } from '@nestjs/common';
import { EventsGateway } from '../events/events.gateway';
import { SessionsService } from '../sessions/sessions.service';
import { removeAvatarFile } from '../users/avatar-file';
import { ChangePasswordDto } from '../users/dto/change-password.dto';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { TokensDto } from './dto/auth-response.dto';

@Injectable()
export class AccountService {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly sessionsService: SessionsService,
    private readonly events: EventsGateway,
  ) {}

  // new tokens keep this device signed in
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<TokensDto> {
    await this.usersService.changePassword(
      userId,
      dto.currentPassword,
      dto.newPassword,
    );
    return this.authService.generateTokens(
      await this.usersService.findById(userId),
    );
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    await this.usersService.assertPassword(userId, password);
    const { avatarUrl } = await this.usersService.findById(userId);
    // other players are told before the cascade
    await this.sessionsService.leaveAll(userId);
    await this.usersService.deleteAccount(userId);
    await removeAvatarFile(userId, avatarUrl);
    this.events.disconnectUser(userId);
  }
}
