import { Transform } from "class-transformer";
import { IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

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
    status: string;

    @IsString()
    @IsOptional()
    desc: string;
}