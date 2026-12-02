import { Test, TestingModule } from '@nestjs/testing';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';
import { FriendshipStatus } from './friendship.entity';

const mockFriendship = () => ({
  id: 'fr-1',
  requesterId: 'uid-1',
  receiverId: 'uid-2',
  status: FriendshipStatus.PENDING,
  createdAt: new Date(),
});

describe('FriendsController', () => {
  let controller: FriendsController;
  let service: {
    sendRequest: jest.Mock;
    listReceived: jest.Mock;
    listFriends: jest.Mock;
    respond: jest.Mock;
    removeFriend: jest.Mock;
  };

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

  it('sendRequest returns friendship dto', async () => {
    service.sendRequest.mockResolvedValue(mockFriendship());
    const result = await controller.sendRequest('uid-1', {
      targetUserId: 'uid-2',
    });
    expect(result.requesterId).toBe('uid-1');
  });

  it('listReceived returns array', async () => {
    service.listReceived.mockResolvedValue([mockFriendship()]);
    const result = await controller.listReceived('uid-2');
    expect(Array.isArray(result)).toBe(true);
  });

  it('listFriends returns array', async () => {
    service.listFriends.mockResolvedValue([]);
    const result = await controller.listFriends('uid-1');
    expect(Array.isArray(result)).toBe(true);
  });

  it('respond returns updated friendship', async () => {
    service.respond.mockResolvedValue({
      ...mockFriendship(),
      status: FriendshipStatus.ACCEPTED,
    });
    const result = await controller.respond('uid-2', 'fr-1', {
      action: 'accept',
    });
    expect(result.status).toBe(FriendshipStatus.ACCEPTED);
  });

  it('remove returns undefined (204)', async () => {
    service.removeFriend.mockResolvedValue(undefined);
    const result = await controller.remove('uid-1', 'fr-1');
    expect(result).toBeUndefined();
  });
});
