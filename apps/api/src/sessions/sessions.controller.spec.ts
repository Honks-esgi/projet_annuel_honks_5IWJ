import { Test, TestingModule } from '@nestjs/testing';
import { UID1 } from '../test/fixtures';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

describe('SessionsController', () => {
  let controller: SessionsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = { listActive: jest.fn(), leave: jest.fn(), disband: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SessionsController],
      providers: [{ provide: SessionsService, useValue: service }],
    }).compile();
    controller = module.get(SessionsController);
  });

  it('lists the sessions of the current user', async () => {
    await controller.listActive(UID1);
    expect(service.listActive).toHaveBeenCalledWith(UID1);
  });

  it('leave and disband act as the current user', async () => {
    await controller.leave(UID1, 'sid');
    await controller.disband(UID1, 'sid');
    expect(service.leave).toHaveBeenCalledWith('sid', UID1);
    expect(service.disband).toHaveBeenCalledWith('sid', UID1);
  });
});
