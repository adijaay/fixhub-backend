import { Transform } from "class-transformer";
import { IsDateString, IsNumber, IsOptional, IsString } from "class-validator";

export class UpdateBookingDto {
    @IsOptional()
    @Transform(({ value }) => (value ? parseInt(value) : value))
    @IsNumber({}, { message: 'roomId must be a valid number' })
    roomId: number;

    @IsOptional()
    @IsDateString()
    startTime?: string;

    @IsOptional()
    @IsDateString()
    endTime?: string;

    @IsOptional()
    @IsString()
    title?: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    status?: string;
}
