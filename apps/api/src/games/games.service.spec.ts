import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';
import { GamesService } from './games.service';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
  igdbId: 114288,
  name: 'Valorant',
  slug: 'valorant',
  coverUrl: 'https://example.com/cover.png',
  genres: ['Tactical Shooter', 'FPS'],
  platforms: ['PC'],
  onlineMax: 10,
  offlineMax: 0,
  active: true,
  updatedAt: new Date(),
  ...overrides,
});

type MockRepo = Partial<Record<keyof Repository<Game>, jest.Mock>>;

const createMockRepo = (): MockRepo => ({
  find: jest.fn(),
  findOneOrFail: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('GamesService', () => {
  let service: GamesService;
  let repo: MockRepo;

  beforeEach(async () => {
    repo = createMockRepo();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GamesService,
        { provide: getRepositoryToken(Game), useValue: repo },
      ],
    }).compile();
    service = module.get(GamesService);
  });

  describe('findAll', () => {
    it('returns all active games when no filter', async () => {
      const games = [makeGame()];
      repo.find!.mockResolvedValue(games);
      const result = await service.findAll({});
      expect(result).toBe(games);
      expect(repo.find).toHaveBeenCalledWith({ where: { active: true } });
    });

    it('filters by platform when platform provided', async () => {
      const games = [makeGame()];
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(games),
      };
      repo.createQueryBuilder!.mockReturnValue(qb);

      const result = await service.findAll({ platform: 'PC' });
      expect(result).toBe(games);
      expect(qb.andWhere).toHaveBeenCalled();
    });

    it('returns empty array when platform does not match (case-sensitive)', async () => {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      repo.createQueryBuilder!.mockReturnValue(qb);

      const result = await service.findAll({ platform: 'pc' });
      expect(result).toEqual([]);
    });
  });

  describe('findById', () => {
    it('returns game when found', async () => {
      const game = makeGame();
      repo.findOneOrFail!.mockResolvedValue(game);
      const result = await service.findById(114288);
      expect(result.name).toBe('Valorant');
    });

    it('throws NotFoundException for unknown igdbId', async () => {
      repo.findOneOrFail!.mockRejectedValue(new Error('not found'));
      await expect(service.findById(999)).rejects.toThrow(NotFoundException);
    });
  });
});
