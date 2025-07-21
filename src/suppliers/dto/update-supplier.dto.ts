import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateSupplierDto {
  @IsString()
  @IsOptional()
  supplier_name: string;

  @IsOptional()
  @IsString()
  contact_name: string;

  @IsOptional()
  @IsString()
  contact_phone: string;

  @IsOptional()
  @IsString()
  contact_email: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseInt(value) : value))
  @IsNumber({}, { message: 'location_id must be a valid number' })
  location_id: number;

  @IsOptional()
  @Transform(({ value }) => (value === '1' || value === 1 ? true : false))
  @IsBoolean({ message: 'status must be a 1 or 0' })
  status: boolean;
}
