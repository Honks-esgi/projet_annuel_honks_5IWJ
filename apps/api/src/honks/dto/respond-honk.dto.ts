import { IsIn } from 'class-validator';

export class RespondHonkDto {
  @IsIn(['accept', 'decline'])
  action: 'accept' | 'decline';
}
