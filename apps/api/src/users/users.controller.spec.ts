import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EventsGateway } from '../events/events.gateway';
import { makeUser, UID1 } from '../test/fixtures';
import { UserStatus } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  let service: Record<string, jest.Mock>;
  const events = { broadcastStatus: jest.fn() };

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
        { provide: EventsGateway, useValue: events },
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

  it('tells friends when the status is changed by hand', async () => {
    await controller.updateMe(UID1, { firstName: 'Al' });
    expect(events.broadcastStatus).not.toHaveBeenCalled();
    await controller.updateMe(UID1, { status: UserStatus.AWAY });
    expect(events.broadcastStatus).toHaveBeenCalledWith(UID1);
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
