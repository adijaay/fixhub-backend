import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateOwnerDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({}, { message: 'parent_id must be a valid number' })
    parent_id?: number;

    @IsOptional()
    @IsString()
    unit_code?: string;
}
