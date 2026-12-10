import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { makeUser, UID1 } from '../test/fixtures';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      findById: jest.fn().mockResolvedValue(makeUser()),
      update: jest.fn().mockResolvedValue(makeUser()),
      search: jest.fn().mockResolvedValue([makeUser()]),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: service },
        { provide: ConfigService, useValue: { get: () => '' } },
      ],
    }).compile();
    controller = module.get(UsersController);
  });

  it('getMe exposes the profile without any secret or internal field', async () => {
    const dto = await controller.getMe(UID1);
    expect(dto).toMatchObject({ id: UID1, email: 'alice@example.com' });
    for (const key of [
      'password',
      'refreshTokenHash',
      'isActive',
      'birthDate',
    ]) {
      expect(dto).not.toHaveProperty(key);
    }
  });

  it('search returns public profiles only (no email)', async () => {
    const [dto] = await controller.search(UID1, { q: 'ali' });
    expect(dto).not.toHaveProperty('email');
    expect(service.search).toHaveBeenCalledWith(UID1, 'ali');
  });

  it('findOne returns a public profile', async () => {
    const dto = await controller.findOne(UID1);
    expect(dto).toEqual(
      expect.objectContaining({ id: UID1, username: 'alice' }),
    );
    expect(dto).not.toHaveProperty('email');
  });
});
