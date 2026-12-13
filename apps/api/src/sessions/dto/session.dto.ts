import { ParticipantRole } from '../session-participant.entity';
import { SessionStatus } from '../session.entity';

export class SessionParticipantDto {
  userId: string;
  role: ParticipantRole;
  joinedAt: Date;
  avatarUrl: string | null;
  username: string;
}

export class SessionDto {
  id: string;
  honkId: string;
  gameId: number;
  gameName: string;
  gameCoverUrl: string | null;
  creatorId: string;
  status: SessionStatus;
  startedAt: Date | null;
  participants: SessionParticipantDto[];
}
