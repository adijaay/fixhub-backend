import { Transform } from "class-transformer";
import { IsDateString, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateBookingDto {
    @Transform(({ value }) => (value ? parseInt(value) : value))
    @IsNumber({}, { message: 'roomId must be a valid number' })
    roomId: number;

    @IsDateString()
    startTime: string;

    @IsDateString()
    endTime: string;

    @IsString()
    title: string;

    @IsOptional()
    @IsString()
    description?: string;
}
