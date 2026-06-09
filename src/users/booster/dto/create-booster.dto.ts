import { Transform } from "class-transformer";
import { IsNotEmpty, IsNumber, IsOptional } from "class-validator";

export class CreateUserBoosterDto {
    @IsNotEmpty()
    @IsOptional()
    @Transform(({ value }) =>
        value === 'null' || value === '' || value === undefined
            ? undefined
            : parseInt(value),
    )
    @IsNumber({}, { message: 'userId must be a valid number' })
    userId: number;

    @IsNotEmpty()
    title: string;

    @IsOptional()
    desc: string;

    @IsOptional()
    date: Date;
}