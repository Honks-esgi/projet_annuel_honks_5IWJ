import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

const uid = 'aaaaaaaa-0000-4000-a000-000000000001';

const makeUser = () => ({
  id: uid,
  username: 'alice',
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Liddell',
});

describe('AuthController', () => {
  let controller: AuthController;
  let service: {
    register: jest.Mock;
    login: jest.Mock;
    refresh: jest.Mock;
    logout: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      register: jest.fn(),
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = module.get(AuthController);
  });

  it('register delegates to service', async () => {
    service.register.mockResolvedValue(makeUser());
    const result = await controller.register({
      email: 'alice@example.com',
      username: 'alice',
      firstName: 'Alice',
      lastName: 'Liddell',
      password: 'password123',
    });
    expect(result).toEqual(makeUser());
  });

  it('login delegates to service', async () => {
    service.login.mockResolvedValue({
      user: makeUser(),
      access_token: 'tok',
      refresh_token: 'ref',
    });
    const result = await controller.login(makeUser() as never);
    expect(result).toHaveProperty('access_token');
    expect(result).toHaveProperty('user');
  });

  it('logout delegates to service', async () => {
    service.logout.mockResolvedValue(undefined);
    await controller.logout(makeUser() as never);
    expect(service.logout).toHaveBeenCalledWith(uid);
  });
});
