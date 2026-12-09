import { Test, TestingModule } from '@nestjs/testing';
import { UID1, UID2 } from '../test/fixtures';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';

describe('FriendsController', () => {
  let controller: FriendsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      sendRequest: jest.fn(),
      listReceived: jest.fn(),
      listFriends: jest.fn(),
      respond: jest.fn(),
      removeFriend: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FriendsController],
      providers: [{ provide: FriendsService, useValue: service }],
    }).compile();
    controller = module.get(FriendsController);
  });

  it('sends the request on behalf of the current user', async () => {
    await controller.sendRequest(UID1, { targetUserId: UID2 });
    expect(service.sendRequest).toHaveBeenCalledWith(UID1, UID2);
  });

  it('passes the action when responding', async () => {
    await controller.respond(UID2, 'fid', { action: 'accept' });
    expect(service.respond).toHaveBeenCalledWith(UID2, 'fid', 'accept');
  });
});
