import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateATSDTO {
  asset_id: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined
      ? undefined
      : parseInt(value),
  )
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;

  @IsDateString()
  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined ? undefined : value,
  )
  start_date: Date;

  @IsDateString()
  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined ? undefined : value,
  )
  expiration_date: Date;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined
      ? undefined
      : parseInt(value),
  )
  @IsNumber({}, { message: 'vendor_id must be a valid number' })
  vendor_id: number;

  @IsString()
  name: string;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined
      ? undefined
      : parseFloat(value),
  )
  @IsNumber({}, { message: 'value_normal must be a valid number' })
  value_normal: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'null' || value === '' || value === undefined
      ? undefined
      : parseFloat(value),
  )
  @IsNumber({}, { message: 'value must be a valid number' })
  value: number;

  @IsOptional()
  @IsString()
  desc: string;

  @IsString()
  @IsOptional()
  no_spk: string;

  @IsOptional()
  @Transform(({ value }) => (value === '1' || value === 1 ? true : false))
  @IsBoolean({ message: 'status must be a 1 or 0' })
  status: boolean;

  @IsOptional()
  rab_content: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return []; // fallback kosong kalau parsing gagal
      }
    }
    return value;
  })
  @IsArray()
  @IsNumber({}, { each: true })
  deletedDocIds?: number[];
}
