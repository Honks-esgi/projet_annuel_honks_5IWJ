import type { ApiFriendDto, ApiGameDto, ApiHonkDto } from './api-types';

export type HonkResponse = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export type ReceivedHonk = {
  id:           string;
  from:         { id: string; name: string; avatarUrl: string | null };
  game:         string;
  sentAt:       string;
  expiresInMin: number;
  response:     HonkResponse;
};

type Lookups = {
  friends: ApiFriendDto[];
  games:   ApiGameDto[];
};

export function formatAgo(fromMs: number, nowMs: number): string {
  const min = Math.max(0, Math.round((nowMs - fromMs) / 60_000));
  if (min < 60) return `${min} min`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}j`;
}

// unanswerable pending honks hidden
export function toReceivedHonks(
  honks: ApiHonkDto[],
  userId: string,
  { friends, games }: Lookups,
  nowMs: number = Date.now(),
): ReceivedHonk[] {
  const friendMap = new Map(friends.map((f) => [f.userId, f]));
  const gameMap   = new Map(games.map((g) => [g.igdbId, g]));

  return honks.flatMap((honk) => {
    const mine = honk.recipients.find((r) => r.userId === userId);
    if (!mine) return [];
    const response = mine.response as HonkResponse;
    const expiresMs = new Date(honk.expiresAt).getTime();
    const open = honk.status === 'ACTIVE' && expiresMs > nowMs;
    if (response === 'PENDING' && !open) return [];

    const creator = friendMap.get(honk.creatorId);
    return [{
      id: honk.id,
      from: {
        id: honk.creatorId,
        name: creator ? `${creator.firstName} ${creator.lastName}` : 'Joueur',
        avatarUrl: creator?.avatarUrl ?? null,
      },
      game: gameMap.get(honk.gameId)?.name ?? 'Jeu inconnu',
      sentAt: formatAgo(new Date(honk.createdAt).getTime(), nowMs),
      expiresInMin: Math.max(0, Math.round((expiresMs - nowMs) / 60_000)),
      response,
    }];
  });
}
