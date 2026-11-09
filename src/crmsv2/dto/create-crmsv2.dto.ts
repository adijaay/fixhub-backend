import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class SubTaskDto {
  @IsString()
  @IsNotEmpty()
  text: string;

  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  completed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class ApprovalDto {
  @IsOptional()
  @IsInt()
  approverId?: number;

  @IsOptional()
  @IsString()
  roleName?: string;

  @IsInt()
  approvalOrder: number;

  @IsOptional()
  @IsString()
  transitionType?: string;
}

export class CreateCrmsv2Dto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsEnum(['STANDARD', 'EMERGENCY', 'NORMAL', 'MINOR', 'MAJOR', 'SIGNIFICANT'])
  type: string;

  @IsEnum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  priority: string;

  @IsEnum(['DEVELOPMENT', 'STAGING', 'PRODUCTION', 'DR', 'UAT', 'TESTING'])
  environment: string;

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
}
