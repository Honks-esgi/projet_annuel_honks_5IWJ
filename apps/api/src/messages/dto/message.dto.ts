import { IsIn, IsString, IsUUID, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsUUID()
  recipientId: string;

  @IsString()
  @MaxLength(2000)
  content: string;
}

export class ReactMessageDto {
  @IsIn(['👍', '👎', '❤️', '😢', '😊'])
  emoji: string;
}

export class ReactionDto {
  emoji: string;
  count: number;
  mine: boolean;
}

export class MessageDto {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: Date;
  readAt: Date | null;
  reactions: ReactionDto[];
}

export class ConversationSummaryDto {
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  lastMessage: string;
  lastMessageAt: Date;
  unreadCount: number;
}
