import { Transform, Type } from 'class-transformer';
import { IsDate, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateComputerDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  serial_number: string;

  @IsString()
  @IsOptional()
  security: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'price must be a valid number' })
  price: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'manufacturer_id must be a valid number' })
  manufacturer_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'models_id must be a valid number' })
  models_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'type_id must be a valid number' })
  type_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'location_id must be a valid number' })
  location_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'status_id must be a valid number' })
  status_id: number;

  @Type(() => Date)
  @IsDate({ message: 'expiration must be a valid date' })
  @IsOptional()
  expiration: Date;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;

  // @IsArray()
  // @Transform(({ value }) => value.split(',').map(Number))
  @IsOptional()
  items: number[];
}
