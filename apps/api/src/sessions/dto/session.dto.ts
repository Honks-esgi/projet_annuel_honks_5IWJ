import { ParticipantRole } from '../session-participant.entity';
import { SessionStatus } from '../session.entity';

export class SessionParticipantDto {
  userId: string;
  role: ParticipantRole;
  joinedAt: Date;
  avatarUrl: string | null;
}

export class SessionDto {
  id: string;
  honkId: string;
  gameId: number;
  creatorId: string;
  status: SessionStatus;
  startedAt: Date | null;
  participants: SessionParticipantDto[];
}
