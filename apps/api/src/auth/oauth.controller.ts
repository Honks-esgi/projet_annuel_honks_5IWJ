import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  PipeTransform,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { User } from '../users/user.entity';
import { CurrentUser } from './current-user.decorator';
import { AuthResponseDto } from './dto/auth-response.dto';
import { OAuthExchangeDto, OAuthLinkUrlDto } from './dto/oauth.dto';
import { OAuthService } from './oauth.service';
import { Public } from './public.decorator';
import { OAuthProvider } from './user-linked-account.entity';

@Injectable()
export class ParseOAuthProviderPipe implements PipeTransform<
  string,
  OAuthProvider
> {
  transform(value: string): OAuthProvider {
    const lower = value.toLowerCase() as OAuthProvider;
    if (!Object.values(OAuthProvider).includes(lower)) {
      throw new BadRequestException(`Unsupported OAuth provider: ${value}`);
    }
    return lower;
  }
}

@UseGuards(ThrottlerGuard)
@Throttle({ auth: {} })
@Controller('auth/oauth')
export class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  @Public()
  @Get('providers')
  getProviders() {
    return { providers: this.oauthService.getEnabledProviders() };
  }

  @Public()
  @Get(':provider/start')
  async startLogin(
    @Param('provider', ParseOAuthProviderPipe) provider: OAuthProvider,
    @Query('redirect_uri') redirectUri: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const url = await this.oauthService.buildAuthorizationUrl(
      provider,
      'login',
      redirectUri,
    );
    res.redirect(302, url);
  }

  @Post(':provider/link-url')
  async getLinkUrl(
    @CurrentUser() user: User,
    @Param('provider', ParseOAuthProviderPipe) provider: OAuthProvider,
    @Body() dto: OAuthLinkUrlDto,
  ): Promise<{ url: string }> {
    const url = await this.oauthService.buildAuthorizationUrl(
      provider,
      'link',
      dto.redirectUri,
      user.id,
    );
    return { url };
  }

  @Public()
  @Get(':provider/callback')
  async callbackGet(
    @Param('provider', ParseOAuthProviderPipe) provider: OAuthProvider,
    @Query() query: Record<string, string | undefined>,
    @Res() res: Response,
  ): Promise<void> {
    const redirectTo = await this.oauthService.handleCallback(provider, query);
    res.redirect(302, this.oauthService.validateRedirectUri(redirectTo));
  }

  // Apple Sign In uses response_mode=form_post
  @Public()
  @Post('apple/callback')
  async appleCallbackPost(
    @Body() body: Record<string, string | undefined>,
    @Res() res: Response,
  ): Promise<void> {
    const redirectTo = await this.oauthService.handleCallback(
      OAuthProvider.APPLE,
      body,
    );
    res.redirect(302, this.oauthService.validateRedirectUri(redirectTo));
  }

  @Public()
  @Post('exchange')
  @HttpCode(HttpStatus.OK)
  exchange(@Body() dto: OAuthExchangeDto): Promise<AuthResponseDto> {
    return this.oauthService.exchangeCode(dto.code);
  }

  @Get('accounts')
  listAccounts(@CurrentUser() user: User) {
    return this.oauthService.listAccounts(user.id);
  }

  @Delete('accounts/:provider')
  @HttpCode(HttpStatus.NO_CONTENT)
  unlinkAccount(
    @CurrentUser() user: User,
    @Param('provider', ParseOAuthProviderPipe) provider: OAuthProvider,
  ): Promise<void> {
    return this.oauthService.unlinkAccount(user.id, provider);
  }
}
