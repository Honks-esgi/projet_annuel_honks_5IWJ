import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import {
  SendSessionMessageDto,
  SessionMessageDto,
} from './dto/session-message.dto';
import { SessionDto } from './dto/session.dto';
import { SessionsService } from './sessions.service';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get()
  listActive(@CurrentUserId() id: string): Promise<SessionDto[]> {
    return this.sessionsService.listActive(id);
  }

  @Get(':id/messages')
  getMessages(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('before') before?: string,
  ): Promise<SessionMessageDto[]> {
    return this.sessionsService.getMessages(id, userId, limit ?? 50, before);
  }

  @Post(':id/messages')
  sendMessage(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SendSessionMessageDto,
  ): Promise<SessionMessageDto> {
    return this.sessionsService.sendMessage(id, userId, body.content);
  }

  @Delete(':id/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  leave(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.sessionsService.leave(id, userId);
  }

  @Delete(':id/disband')
  @HttpCode(HttpStatus.NO_CONTENT)
  disband(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.sessionsService.disband(id, userId);
  }
}
