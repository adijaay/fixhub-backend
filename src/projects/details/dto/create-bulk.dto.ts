import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, ValidateNested } from "class-validator";
import { CreateProjectDetailsDto } from "./create-projectdetails.dto";

export class BulkCreateProjectDetailsDto {
    @IsArray()
    @ArrayMinSize(1, { message: 'At least one project detail is required' })
    @ArrayMaxSize(100, { message: 'Maximum 100 project details allowed per request' })
    @ValidateNested({ each: true })
    @Type(() => CreateProjectDetailsDto)
    data: CreateProjectDetailsDto[];
}