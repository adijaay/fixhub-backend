import { IsOptional, IsString } from 'class-validator';

export class SubmitCrmsv2Dto {
  @IsOptional()
  @IsString()
  notes?: string;
}
