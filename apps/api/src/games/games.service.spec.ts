import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { mockRepo, MockRepo } from '../test/mock-data-source';
import { Game } from './game.entity';
import { UserFavoriteGame } from './user-favorite-game.entity';
import { GamesService } from './games.service';

describe('GamesService', () => {
  let service: GamesService;
  let repo: MockRepo;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = mockRepo();
    qb = {};
    for (const m of ['where', 'andWhere', 'orderBy']) {
      qb[m] = jest.fn().mockReturnValue(qb);
    }
    qb.getMany = jest.fn().mockResolvedValue([]);
    (repo as unknown as Record<string, jest.Mock>).createQueryBuilder = jest
      .fn()
      .mockReturnValue(qb);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GamesService,
        { provide: getRepositoryToken(Game), useValue: repo },
        {
          provide: getRepositoryToken(UserFavoriteGame),
          useValue: { find: jest.fn().mockResolvedValue([]) },
        },
      ],
    }).compile();
    service = module.get(GamesService);
  });

  it('lists active games without platform filter', async () => {
    await service.findAll({}, 'user-1');
    expect(qb.where).toHaveBeenCalledWith('g.active = true');
    expect(qb.andWhere).not.toHaveBeenCalled();
  });

  it('filters on the platform case-insensitively', async () => {
    await service.findAll({ platform: 'pc' }, 'user-1');
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('lower(p) = lower(:platform)'),
      { platform: 'pc' },
    );
  });

  it('findById throws NotFound for an unknown or inactive game', async () => {
    await expect(service.findById(42)).rejects.toThrow(NotFoundException);
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { igdbId: 42, active: true },
    });
  });
});
