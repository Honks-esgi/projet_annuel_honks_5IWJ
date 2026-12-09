import { Test, TestingModule } from '@nestjs/testing';
import { UID1, UID2 } from '../test/fixtures';
import { HonksController } from './honks.controller';
import { HonksService } from './honks.service';

describe('HonksController', () => {
  let controller: HonksController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      listReceived: jest.fn(),
      listSent: jest.fn(),
      respond: jest.fn(),
      cancel: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HonksController],
      providers: [{ provide: HonksService, useValue: service }],
    }).compile();
    controller = module.get(HonksController);
  });

  it('creates a honk for the current user', async () => {
    const dto = { gameId: 570, recipientIds: [UID2] };
    await controller.create(UID1, dto);
    expect(service.create).toHaveBeenCalledWith(UID1, dto);
  });

  it('forwards Honk back / No Honk', async () => {
    await controller.respond(UID2, 'hid', { action: 'decline' });
    expect(service.respond).toHaveBeenCalledWith(UID2, 'hid', 'decline');
  });

  it('cancels as the current user', async () => {
    await controller.cancel(UID1, 'hid');
    expect(service.cancel).toHaveBeenCalledWith('hid', UID1);
  });
});
