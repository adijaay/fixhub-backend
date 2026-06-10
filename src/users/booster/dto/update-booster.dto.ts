import { Transform } from "class-transformer";
import { IsArray, IsNotEmpty, IsNumber, IsOptional } from "class-validator";

export class UpdateUserBoosterDto {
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

    documents: string[];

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