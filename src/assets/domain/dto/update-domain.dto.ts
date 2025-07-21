import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateDomainDto {
  @IsOptional()
  @IsString()
  domain_name: string;

  asset_id: number;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;

  @IsOptional()
  nameservers: string;

  @IsOptional()
  ip_address: string;

  @IsDateString()
  @IsOptional()
  registration_date: Date;

  @IsDateString()
  @IsOptional()
  expiration_date: Date;

  @IsOptional()
  @Transform(({ value }) => (value === '1' || value === 1 ? true : false))
  @IsBoolean({ message: 'ssl_status must be a 1 or 0' })
  ssl_status: boolean;

  @IsOptional()
  ssl_expiry: Date;

  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsOptional()
  @IsNumber({}, { message: 'registar_id must be a valid number' })
  registar_id: number;

  @IsOptional()
  @IsString()
  notes: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'price must be a valid number' })
  price?: number;

  @IsOptional()
  @Transform(({ value }) => (value === '1' || value === 1 ? true : false))
  @IsBoolean({ message: 'status must be a 1 or 0' })
  status: boolean;
}
