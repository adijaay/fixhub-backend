import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class QueryCrmsv2Dto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum([
    'DRAFT', 'SUBMITTED', 'IN_REVIEW', 'REVIEWED', 'IN_APPROVAL',
    'APPROVED', 'REJECTED', 'IN_PROGRESS', 'TESTING', 'IMPLEMENTED',
    'VERIFIED', 'CLOSED', 'CANCELLED',
  ])
  status?: string;

  @IsOptional()
  @IsEnum(['STANDARD', 'EMERGENCY', 'NORMAL', 'MINOR', 'MAJOR', 'SIGNIFICANT'])
  type?: string;

  @IsOptional()
  @IsEnum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  priority?: string;

  @IsOptional()
  @IsEnum(['DEVELOPMENT', 'STAGING', 'PRODUCTION', 'DR', 'UAT', 'TESTING'])
  environment?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  createdById?: number;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  assignedToId?: number;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  categoryId?: number;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  per_page?: number = 10;

  @IsOptional()
  @IsString()
  sortBy?: string = 'created_at';

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
