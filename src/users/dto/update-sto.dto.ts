import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsNumber, IsOptional, IsString, Matches } from 'class-validator';

export enum Levels {
    Junior = 'Junior',
    JuniorMiddle = 'Junior-MiddleExp',
    JuniorSenior = 'Junior-SeniorExp',
    Middle = 'Middle',
    MiddleJunior = 'Middle-JuniorExp',
    MiddleSenior = 'Middle-SeniorExp',
    Senior = 'Senior',
    SeniorMiddle = 'Senior-MiddleExp',
    SeniorJunior = 'Senior-JuniorExp',
}

export class UpdateUseratSTODto {
    @IsString()
    @IsOptional()
    name: string;

    @IsOptional()
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'positionId must be a valid number' })
    positionId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({}, { message: 'availability must be a valid number' })
    availability?: number;

    @IsOptional()
    @IsString()
    @IsEnum(Levels, { message: 'levels must be one of the following: Junior, Junior-MiddleExp, Junior-SeniorExp, Middle, Middle-JuniorExp, Middle-SeniorExp, Senior, Senior-JuniorExp, Senior-MiddleExp' })
    levels?: string;

    @IsBoolean()
    @IsOptional()
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            return value.toLowerCase() === 'true';
        }
        return Boolean(value);
    })
    isManualAvail?: boolean;
}
