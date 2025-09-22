import { Type } from 'class-transformer';
import { IsArray, ValidateNested, ArrayMinSize, ArrayMaxSize, IsOptional, IsNumber } from 'class-validator';

export class UpdateProjectDetailDto {
    @IsOptional()
    @IsNumber()
    id?: number; // Optional untuk upsert operations

    @IsOptional()
    @IsNumber()
    projectId?: number;

    @IsOptional()
    phase?: string;

    @IsOptional()
    key?: string;

    @IsOptional()
    value?: string;
}

export class BulkUpdateProjectDetailsDto {
    @IsArray()
    @ArrayMinSize(1, { message: 'At least one project detail is required' })
    @ArrayMaxSize(100, { message: 'Maximum 100 project details allowed per request' })
    @ValidateNested({ each: true })
    @Type(() => UpdateProjectDetailDto)
    updates: UpdateProjectDetailDto[];
}

export class BulkUpsertProjectDetailsDto {
    @IsArray()
    @ArrayMinSize(1, { message: 'At least one project detail is required' })
    @ArrayMaxSize(100, { message: 'Maximum 100 project details allowed per request' })
    @ValidateNested({ each: true })
    @Type(() => UpdateProjectDetailDto)
    updates: UpdateProjectDetailDto[];
}
