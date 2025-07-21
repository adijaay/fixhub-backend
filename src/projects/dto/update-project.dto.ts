import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateProjectDTO {
  @IsString()
  @IsOptional()
  name: string;

  @IsOptional()
  @IsString()
  description: string;

  @IsOptional()
  start_date: Date;

  @IsOptional()
  end_date: Date;

  @IsOptional()
  @Transform(({ value }) => (value ? parseInt(value) : value))
  @IsNumber({}, { message: 'status_id must be a valid number' })
  status_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'status_id must be a valid number' })
  value: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;

  @IsOptional()
  items: number[];
}
