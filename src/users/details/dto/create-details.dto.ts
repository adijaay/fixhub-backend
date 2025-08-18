import { Transform } from "class-transformer";
import { IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateUserDetailsDto {
    @IsNotEmpty()
    @IsOptional()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined
            ? undefined
            : parseInt(value),
    )
    @IsNumber({}, { message: 'userId must be a valid number' })
    userId: number;

    @IsString()
    @IsNotEmpty()
    value: string;

    @IsString()
    @IsNotEmpty()
    key: string;
}