import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { Platform } from './platform.entity';
import { PlatformsService } from './platforms.service';

@Controller('platforms')
export class PlatformsController {
  constructor(private readonly platformsService: PlatformsService) {}

  @Public()
  @Get()
  findActive(): Promise<Platform[]> {
    return this.platformsService.findActive();
  }
}
