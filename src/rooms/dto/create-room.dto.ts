import { Transform } from "class-transformer";
import { IsNumber, IsOptional, IsString } from "class-validator";

export class CreateRoomDto {
    @IsString()
    name: string;

    @IsOptional()
    @IsString()
    location?: string;

    @IsOptional()
    @Transform(({ value }) => (value ? parseInt(value) : value))
    @IsNumber({}, { message: 'capacity must be a valid number' })
    capacity?: number;
}
