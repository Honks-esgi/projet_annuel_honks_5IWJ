import type { ApiFriendDto, ApiGameDto, ApiHonkDto } from './api-types';
import { formatAgo, toReceivedHonks } from './honks';

const NOW = Date.parse('2026-12-09T20:00:00Z');
const ME = 'me';
const ALICE = 'alice-id';

const friends: ApiFriendDto[] = [{
  friendshipId: 'f1', userId: ALICE, username: 'alice', firstName: 'Alice', lastName: 'Martin',
  avatarUrl: null, status: 'ONLINE',
}];
const games: ApiGameDto[] = [{ igdbId: 1, name: 'Valorant', coverUrl: null, platforms: ['PC'] }];

function honk(overrides: Partial<ApiHonkDto> = {}, response = 'PENDING'): ApiHonkDto {
  return {
    id: 'h1',
    creatorId: ALICE,
    gameId: 1,
    message: null,
    status: 'ACTIVE',
    createdAt: '2026-12-09T19:50:00Z',
    expiresAt: '2026-12-09T20:30:00Z',
    recipients: [{ id: 'r1', userId: ME, response }],
    ...overrides,
  };
}

describe('toReceivedHonks', () => {
  it('maps an open honk with creator name, game and timings', () => {
    expect(toReceivedHonks([honk()], ME, { friends, games }, NOW)).toEqual([{
      id: 'h1',
      from: { id: ALICE, name: 'Alice Martin', avatarUrl: null },
      game: 'Valorant',
      sentAt: '10 min',
      expiresInMin: 30,
      response: 'PENDING',
    }]);
  });

  it('uses the honk id so the respond call targets the honk, not the recipient row', () => {
    const [mapped] = toReceivedHonks([honk()], ME, { friends, games }, NOW);
    expect(mapped.id).toBe('h1');
  });

  it('skips honks where the user is not a recipient', () => {
    const other = honk({ recipients: [{ id: 'r2', userId: 'someone', response: 'PENDING' }] });
    expect(toReceivedHonks([other], ME, { friends, games }, NOW)).toEqual([]);
  });

  it('hides pending honks that can no longer be answered', () => {
    const expired = honk({ id: 'h2', expiresAt: '2026-12-09T19:59:00Z' });
    const cancelled = honk({ id: 'h3', status: 'CANCELLED' });
    expect(toReceivedHonks([expired, cancelled], ME, { friends, games }, NOW)).toEqual([]);
  });

  it('keeps answered honks even after expiry, for the history tabs', () => {
    const old = honk({ expiresAt: '2026-12-09T19:00:00Z', status: 'EXPIRED' }, 'ACCEPTED');
    expect(toReceivedHonks([old], ME, { friends, games }, NOW)[0].response).toBe('ACCEPTED');
  });

  it('never shows a raw id when the creator is unknown', () => {
    const [mapped] = toReceivedHonks([honk({ creatorId: 'gone' })], ME, { friends, games }, NOW);
    expect(mapped.from.name).toBe('Joueur');
  });
});

describe('formatAgo', () => {
  it('formats minutes, hours and days', () => {
    expect(formatAgo(NOW - 5 * 60_000, NOW)).toBe('5 min');
    expect(formatAgo(NOW - 3 * 3_600_000, NOW)).toBe('3h');
    expect(formatAgo(NOW - 2 * 86_400_000, NOW)).toBe('2j');
  });
});
