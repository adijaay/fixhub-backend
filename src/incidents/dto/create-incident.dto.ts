import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateIncidentDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  priority: string;

  @IsString()
  impact: string;

  @IsOptional()
  resolvedDate?: Date;

  @IsOptional()
  urgency: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  created_by_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'assigneeId must be a valid number' })
  assigneeId: number;

  @IsOptional()
  @Type(() => Number)
  categoryId: number;

  @IsOptional()
  causes: string;

  @IsOptional()
  impacts: string;
}
