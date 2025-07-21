import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateStatusItemDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @Transform(({ value }) => (value !== null ? parseInt(value, 10) : null))
  @IsNumber({}, { message: 'parent_id must be a valid number' })
  parent_id: number;

  item_status: string;
}
