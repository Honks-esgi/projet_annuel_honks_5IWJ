import { Test, TestingModule } from '@nestjs/testing';
import {
  HealthCheckService,
  MemoryHealthIndicator,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;
  let health: { check: jest.Mock };
  let db: { pingCheck: jest.Mock };
  let memory: { checkHeap: jest.Mock };

  beforeEach(async () => {
    health = {
      check: jest.fn((indicators: Array<() => unknown>) =>
        Promise.all(indicators.map((fn) => fn())),
      ),
    };
    db = {
      pingCheck: jest.fn().mockResolvedValue({ database: { status: 'up' } }),
    };
    memory = {
      checkHeap: jest.fn().mockResolvedValue({ memory_heap: { status: 'up' } }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: HealthCheckService, useValue: health },
        { provide: TypeOrmHealthIndicator, useValue: db },
        { provide: MemoryHealthIndicator, useValue: memory },
      ],
    }).compile();
    controller = module.get(HealthController);
  });

  it('checks both the database and the heap', async () => {
    await controller.check();
    expect(db.pingCheck).toHaveBeenCalledWith('database', { timeout: 1500 });
    expect(memory.checkHeap).toHaveBeenCalledWith(
      'memory_heap',
      512 * 1024 * 1024,
    );
  });
});
