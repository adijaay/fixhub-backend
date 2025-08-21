import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  // @IsString()
  // @IsNotEmpty()
  // username: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'role must be a valid number' })
  role: number;

  @IsOptional()
  image?: string;

  @IsOptional()
  @IsString()
  np: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === undefined || value === '') {
      return undefined;
    }
    return parseFloat(value);
  })
  @IsNumber({}, { message: 'department_id must be a valid number' })
  department_id?: number;

  @IsOptional()
  @IsString()
  @Matches(/^628\d+$/, { message: 'phone must start with 628' })
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
  @IsNumber({}, { message: 'positionId must be a valid number' })
  positionId?: number;

  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'availbility must be a valid number' })
  availbility?: number;

  @IsOptional()
  @IsString()
  levels?: string;
}
