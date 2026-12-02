import { Test, TestingModule } from '@nestjs/testing';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { SessionStatus } from './session.entity';

const mockSession = () => ({
  id: 's-1',
  honkId: 'h-1',
  creatorId: 'u-1',
  status: SessionStatus.ACTIVE,
  startedAt: new Date(),
  participants: [],
});

describe('SessionsController', () => {
  let controller: SessionsController;
  let service: { listActive: jest.Mock; leave: jest.Mock; disband: jest.Mock };

  beforeEach(async () => {
    service = { listActive: jest.fn(), leave: jest.fn(), disband: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SessionsController],
      providers: [{ provide: SessionsService, useValue: service }],
    }).compile();
    controller = module.get(SessionsController);
  });

  it('listActive returns array', async () => {
    service.listActive.mockResolvedValue([mockSession()]);
    expect(Array.isArray(await controller.listActive('u-1'))).toBe(true);
  });

  it('leave returns undefined (204)', async () => {
    service.leave.mockResolvedValue(undefined);
    expect(await controller.leave('u-1', 's-1')).toBeUndefined();
  });

  it('disband returns undefined (204)', async () => {
    service.disband.mockResolvedValue(undefined);
    expect(await controller.disband('u-1', 's-1')).toBeUndefined();
  });
});
