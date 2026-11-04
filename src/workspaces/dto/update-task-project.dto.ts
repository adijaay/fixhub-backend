import { IsString, IsOptional } from 'class-validator';

export class UpdateTaskProjectDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
