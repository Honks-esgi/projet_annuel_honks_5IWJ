import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { ChangePasswordDto } from '../users/dto/change-password.dto';
import { DeleteAccountDto } from '../users/dto/delete-account.dto';
import { AccountService } from './account.service';
import { TokensDto } from './dto/auth-response.dto';

// actions that require the current password — stricter than global default (100/60s)
@Throttle({ default: { limit: 5, ttl: 60_000 } })
@Controller('users/me')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Post('password')
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentUserId() id: string,
    @Body() dto: ChangePasswordDto,
  ): Promise<TokensDto> {
    return this.accountService.changePassword(id, dto);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAccount(
    @CurrentUserId() id: string,
    @Body() dto: DeleteAccountDto,
  ): Promise<void> {
    return this.accountService.deleteAccount(id, dto.password);
  }
}
