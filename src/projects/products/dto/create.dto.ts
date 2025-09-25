import { Transform } from "class-transformer";
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateProjectDProductsDto {
    @IsNotEmpty()
    @IsOptional()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined
            ? undefined
            : parseInt(value),
    )
    @IsNumber({}, { message: 'projectId must be a valid number' })
    projectId: number;

    @IsNotEmpty()
    @IsOptional()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined
            ? undefined
            : parseInt(value),
    )
    @IsNumber({}, { message: 'productId must be a valid number' })
    productId: number;

    @IsString()
    @IsNotEmpty()
    @IsIn(['cancel', 'on_going', 'done', 'suspend'], {
        message: 'project_status must be one of: cancel, on_going, done'
    })
    status: string;

    @IsString()
    @IsOptional()
    desc: string;
}