import { Test, TestingModule } from '@nestjs/testing';
import { HonksController } from './honks.controller';
import { HonksService } from './honks.service';
import { HonkStatus } from './honk.entity';

const mockHonk = () => ({
  id: 'h-1',
  creatorId: 'u-1',
  gameId: 570,
  message: null,
  status: HonkStatus.ACTIVE,
  expiresAt: new Date(),
  createdAt: new Date(),
  recipients: [],
});

describe('HonksController', () => {
  let controller: HonksController;
  let service: {
    create: jest.Mock;
    respond: jest.Mock;
    listReceived: jest.Mock;
    listSent: jest.Mock;
    cancel: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      respond: jest.fn(),
      listReceived: jest.fn(),
      listSent: jest.fn(),
      cancel: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HonksController],
      providers: [{ provide: HonksService, useValue: service }],
    }).compile();
    controller = module.get(HonksController);
  });

  it('create returns honk dto', async () => {
    service.create.mockResolvedValue(mockHonk());
    const result = await controller.create('u-1', {
      gameId: 570,
      recipientIds: ['u-2'],
    });
    expect(result.creatorId).toBe('u-1');
  });

  it('listReceived returns array', async () => {
    service.listReceived.mockResolvedValue([mockHonk()]);
    expect(Array.isArray(await controller.listReceived('u-1'))).toBe(true);
  });

  it('listSent returns array', async () => {
    service.listSent.mockResolvedValue([mockHonk()]);
    expect(Array.isArray(await controller.listSent('u-1'))).toBe(true);
  });

  it('respond returns updated honk', async () => {
    service.respond.mockResolvedValue(mockHonk());
    expect(
      await controller.respond('u-2', 'h-1', { action: 'accept' }),
    ).toBeDefined();
  });

  it('cancel returns undefined (204)', async () => {
    service.cancel.mockResolvedValue(undefined);
    expect(await controller.cancel('u-1', 'h-1')).toBeUndefined();
  });
});
