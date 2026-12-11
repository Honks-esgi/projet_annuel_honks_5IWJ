import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateFlockDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;
}

export class RenameFlockDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;
}

export class AddFlockMemberDto {
  @IsUUID()
  userId: string;
}

export class FlockMemberDto {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export class FlockDto {
  id: string;
  name: string;
  ownerId: string;
  members: FlockMemberDto[];
  createdAt: Date;
}
