import { Transform, Type } from "class-transformer";
import {
    IsArray,
    IsBoolean,
    IsDateString,
    IsString,
    ValidateNested,
    IsNotEmpty,
    IsOptional
} from "class-validator";

class SubTaskDto {
    @IsString()
    @IsNotEmpty()
    text: string;

    @IsBoolean()
    completed: boolean;
}

class ApprovalDto {
    @IsString()
    @IsNotEmpty()
    role: string;

    @IsBoolean()
    approved: boolean;
}

export class CreateChangeRequestDto {
    @IsString()
    title: string;

    @IsString()
    description: string;

    @IsString()
    priority: string;

    @IsString()
    environment: string;

    @IsString()
    type: string;

    @IsString()
    status: string;

    // Add the missing isPublic property
    @IsBoolean()
    @IsOptional()
    isPublic?: boolean;

    @IsDateString()
    @IsOptional()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined ? undefined : value,
    )
    deadline?: Date;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => SubTaskDto)
    @IsOptional()
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch {
                return [];
            }
        }
        return Array.isArray(value) ? value : [];
    })
    subTasks?: SubTaskDto[];

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ApprovalDto)
    @IsOptional()
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch {
                return [];
            }
        }
        return Array.isArray(value) ? value : [];
    })
    approvals?: ApprovalDto[];

    @IsOptional()
    created_by_id?: number;
}
