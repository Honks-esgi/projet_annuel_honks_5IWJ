import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import {
  AddFlockMemberDto,
  CreateFlockDto,
  FlockDto,
  RenameFlockDto,
} from './dto/flock.dto';
import { FlocksService } from './flocks.service';

@Controller('flocks')
export class FlocksController {
  constructor(private readonly flocksService: FlocksService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUserId() userId: string,
    @Body() dto: CreateFlockDto,
  ): Promise<FlockDto> {
    return this.flocksService.create(userId, dto);
  }

  @Get()
  list(@CurrentUserId() userId: string): Promise<FlockDto[]> {
    return this.flocksService.list(userId);
  }

  @Get(':id')
  get(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<FlockDto> {
    return this.flocksService.get(userId, id);
  }

  @Patch(':id')
  rename(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenameFlockDto,
  ): Promise<FlockDto> {
    return this.flocksService.rename(userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.flocksService.delete(userId, id);
  }

  @Post(':id/members')
  addMember(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddFlockMemberDto,
  ): Promise<FlockDto> {
    return this.flocksService.addMember(userId, id, dto.userId);
  }

  @Delete(':id/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
  ): Promise<void> {
    return this.flocksService.removeMember(userId, id, memberId);
  }
}
