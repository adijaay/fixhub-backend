import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ApproveCrmsv2Dto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
