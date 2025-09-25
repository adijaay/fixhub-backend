import {
    IsString,
    IsOptional,
    IsDateString,
    IsNumber,
    MaxLength,
    IsIn,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateProjectDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    project_number?: string;

    @IsString()
    @MaxLength(255)
    name: string;

    @IsOptional()
    @IsString()
    desc?: string;

    @IsOptional()
    @IsDateString()
    @Transform(({ value }) => value ? new Date(value).toISOString() : undefined)
    start_date?: string;

    @IsOptional()
    @IsDateString()
    @Transform(({ value }) => value ? new Date(value).toISOString() : undefined)
    end_date?: string;

    @IsOptional()
    @IsNumber()
    @Transform(({ value }) => value ? parseFloat(value) : undefined)
    value?: number;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    @IsIn(['Planning', 'Development', 'Testing', 'Deployment', 'Completed'])
    phase?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    @IsIn(['Low', 'Medium', 'High', 'Critical'])
    risk?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    @IsIn(['Active', 'Inactive', 'On Hold', 'Cancelled'])
    phase_status?: string;

    project_status?: string;

    // ... semua field lainnya dengan validasi yang sesuai
}
