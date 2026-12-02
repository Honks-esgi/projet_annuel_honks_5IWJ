import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { CreateFriendRequestDto } from './dto/create-friend-request.dto';
import { FriendDto, FriendshipDto } from './dto/friend.dto';
import { RespondFriendRequestDto } from './dto/respond-friend-request.dto';
import { FriendsService } from './friends.service';

@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Post('requests')
  @HttpCode(201)
  sendRequest(
    @CurrentUserId() id: string,
    @Body() dto: CreateFriendRequestDto,
  ): Promise<FriendshipDto> {
    return this.friendsService.sendRequest(id, dto.targetUserId);
  }

  @Get('requests/received')
  listReceived(@CurrentUserId() id: string): Promise<FriendshipDto[]> {
    return this.friendsService.listReceived(id);
  }

  @Get()
  listFriends(@CurrentUserId() id: string): Promise<FriendDto[]> {
    return this.friendsService.listFriends(id);
  }

  @Patch('requests/:id')
  respond(
    @CurrentUserId() currentUserId: string,
    @Param('id') id: string,
    @Body() dto: RespondFriendRequestDto,
  ): Promise<FriendshipDto> {
    return this.friendsService.respond(currentUserId, id, dto.action);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUserId() currentUserId: string,
    @Param('id') id: string,
  ): Promise<void> {
    return this.friendsService.removeFriend(currentUserId, id);
  }
}
