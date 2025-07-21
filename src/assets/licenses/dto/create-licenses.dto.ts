import { Transform } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateLicensesDto {
  @IsString()
  name: string;

  @IsOptional()
  description: string;

  @IsOptional()
  serial_number: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'publisher_id must be a valid number' })
  publisher_id: number;

  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsOptional()
  @IsNumber({}, { message: 'status_id must be a valid number' })
  status_id: number;

  @IsDateString()
  @IsOptional()
  expiration: Date;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'type_id must be a valid number' })
  type_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'price must be a valid number' })
  price?: number;

  @IsOptional()
  items: number[];

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;
}
