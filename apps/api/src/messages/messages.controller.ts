import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import {
  ConversationSummaryDto,
  MessageDto,
  ReactMessageDto,
  SendMessageDto,
} from './dto/message.dto';
import { MessagesService } from './messages.service';

@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  send(
    @CurrentUserId() userId: string,
    @Body() dto: SendMessageDto,
  ): Promise<MessageDto> {
    return this.messagesService.send(userId, dto);
  }

  @Get('conversations')
  getConversations(
    @CurrentUserId() userId: string,
  ): Promise<ConversationSummaryDto[]> {
    return this.messagesService.getConversations(userId);
  }

  @Get('conversation/:userId')
  getConversation(
    @CurrentUserId() currentUserId: string,
    @Param('userId', ParseUUIDPipe) otherUserId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ): Promise<MessageDto[]> {
    return this.messagesService.getConversation(
      currentUserId,
      otherUserId,
      limit ? Math.min(Number(limit), 100) : 50,
      before,
    );
  }

  @Patch('conversation/:userId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markRead(
    @CurrentUserId() currentUserId: string,
    @Param('userId', ParseUUIDPipe) otherUserId: string,
  ): Promise<void> {
    return this.messagesService.markRead(currentUserId, otherUserId);
  }

  @Post(':id/react')
  @HttpCode(HttpStatus.OK)
  react(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) messageId: string,
    @Body() dto: ReactMessageDto,
  ): Promise<MessageDto> {
    return this.messagesService.toggleReaction(userId, messageId, dto.emoji);
  }
}
