import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { SubTaskDto, ApprovalDto } from './create-crmsv2.dto';

export class UpdateCrmsv2Dto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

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
  @IsString()
  riskLevel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  rollbackPlan?: string;

  @IsOptional()
  @IsObject()
  impactAnalysis?: Record<string, any>;

  @IsOptional()
  @IsDate()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined ? undefined : new Date(value),
  )
  startDatetime?: Date;

  @IsOptional()
  @IsDate()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined ? undefined : new Date(value),
  )
  endDatetime?: Date;

  @IsOptional()
  @IsDate()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined ? undefined : new Date(value),
  )
  deadline?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  justification?: string;

  @IsOptional()
  @IsInt()
  assignedToId?: number;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsArray()
  @Type(() => SubTaskDto)
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return value;
  })
  subTasks?: SubTaskDto[];

  @IsOptional()
  @IsArray()
  @Type(() => ApprovalDto)
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return value;
  })
  approvals?: ApprovalDto[];

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  deletedDocIds?: number[];
}
