import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { CreateHonkDto } from './dto/create-honk.dto';
import { HonkDto } from './dto/honk.dto';
import { RespondHonkDto } from './dto/respond-honk.dto';
import { HonksService } from './honks.service';

@Controller('honks')
export class HonksController {
  constructor(private readonly honksService: HonksService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUserId() id: string,
    @Body() dto: CreateHonkDto,
  ): Promise<HonkDto> {
    return this.honksService.create(id, dto);
  }

  @Get('received')
  listReceived(@CurrentUserId() id: string): Promise<HonkDto[]> {
    return this.honksService.listReceived(id);
  }

  @Get('sent')
  listSent(@CurrentUserId() id: string): Promise<HonkDto[]> {
    return this.honksService.listSent(id);
  }

  // honk back no honk
  @Patch(':id/respond')
  respond(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondHonkDto,
  ): Promise<HonkDto> {
    return this.honksService.respond(userId, id, dto.action);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.honksService.cancel(id, userId);
  }
}
