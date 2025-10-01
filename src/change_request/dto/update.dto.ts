import { Transform, Type } from "class-transformer";
import { IsArray, IsBoolean, IsDate, IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator";

class SubTaskDto {
    @IsString()
    text: string;

    @IsBoolean()
    completed: boolean;
}

export class ApprovalDto {
    @IsString()
    @IsNotEmpty()
    role: string;

    @IsBoolean()
    approved: boolean;
}

export class UpdateChangeRequestDto {
    @IsString()
    title: string;

    @IsString()
    description: string

    @IsString()
    priority: string

    @IsString()
    environment: string

    @IsString()
    type: string

    @IsDate()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined ? undefined : value,
    )
    deadline: Date;

    @IsString()
    status: string;

    @IsArray()
    // @ValidateNested({ each: true })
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

    @IsArray()
    // @ValidateNested({ each: true })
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

    created_by_id?: number;

    @IsOptional()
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
    @IsArray()
    @IsNumber({}, { each: true })
    deletedDocIds?: number[];
}