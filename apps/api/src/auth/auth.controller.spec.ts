import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { makeUser, UID1 } from '../test/fixtures';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      register: jest.fn(),
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'auth', ttl: 60_000, limit: 5 }]),
      ],
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();
    controller = module.get(AuthController);
  });

  it('login delegates the authenticated user to the service', async () => {
    const user = makeUser();
    service.login.mockResolvedValue({ user: { id: UID1 } });
    await controller.login(user);
    expect(service.login).toHaveBeenCalledWith(user);
  });

  it('refresh forwards the token from the body', async () => {
    await controller.refresh({ refreshToken: 'a.b.c' });
    expect(service.refresh).toHaveBeenCalledWith('a.b.c');
  });

  it('logout revokes the refresh token of the current user', async () => {
    await controller.logout(makeUser());
    expect(service.logout).toHaveBeenCalledWith(UID1);
  });
});
