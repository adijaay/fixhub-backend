import { IsNumber, IsOptional, IsString } from 'class-validator';

export class AddMemberDto {
  @IsNumber()
  user_id: number;

  @IsString()
  @IsOptional()
  role?: string;
}
