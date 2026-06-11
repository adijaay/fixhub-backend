import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectCrmsv2Dto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}
