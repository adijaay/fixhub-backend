import { Transform } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator';

export class CreateAnnouncementDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  content?: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'publisher_id must be a valid number' })
  status?: string;
}
