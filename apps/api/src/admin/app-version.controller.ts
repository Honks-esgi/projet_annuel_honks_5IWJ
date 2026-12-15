import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/public.decorator';

type AppVersionDto = {
  latestVersion: string;
  forceUpdate: boolean;
  updateUrl: string;
};

@Controller('app')
export class AppVersionController {
  constructor(private readonly config: ConfigService) {}

  @Public()
  @Get('version')
  getVersion(): AppVersionDto {
    return {
      latestVersion: this.config.get<string>('APP_LATEST_VERSION') ?? '1.0.0',
      forceUpdate: this.config.get<string>('APP_FORCE_UPDATE') === 'true',
      updateUrl: this.config.get<string>('APP_UPDATE_URL') ?? '',
    };
  }
}
