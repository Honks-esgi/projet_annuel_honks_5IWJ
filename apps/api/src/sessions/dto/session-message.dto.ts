import { IsString, MaxLength, MinLength } from 'class-validator';

export class SessionMessageDto {
  id: string;
  sessionId: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  content: string;
  createdAt: Date;
}

export class SendSessionMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;
}
