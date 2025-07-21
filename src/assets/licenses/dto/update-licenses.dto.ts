import { Transform, Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateLicensesDto {
  @IsString()
  @IsOptional()
  name: string;

  @IsOptional()
  description: string;

  @IsOptional()
  serial_number: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'publisher_id must be a valid number' })
  publisher_id: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'status_id must be a valid number' })
  @IsOptional()
  status_id: number;

  @IsDateString()
  @IsOptional()
  expiration: Date;

  @Type(() => Number)
  @IsOptional()
  @IsNumber({}, { message: 'type_id must be a valid number' })
  type_id: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'publisher_id must be a valid number' })
  price?: number;

  @IsOptional()
  items: number[];

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;
}
