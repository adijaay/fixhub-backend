import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateTaskProjectDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;
}
