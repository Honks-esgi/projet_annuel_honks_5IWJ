import { HonkResponse } from '../honk-recipient.entity';
import { HonkStatus } from '../honk.entity';

export class HonkRecipientDto {
  id: string;
  userId: string;
  response: HonkResponse;
  respondedAt: Date | null;
}

export class HonkDto {
  id: string;
  creatorId: string;
  gameId: number;
  gameName: string;
  message: string | null;
  status: HonkStatus;
  expiresAt: Date;
  createdAt: Date;
  recipients: HonkRecipientDto[];
}
