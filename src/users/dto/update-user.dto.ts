import { Type } from 'class-transformer';
import { IsEmail, IsNumber, IsOptional, IsString, Matches } from 'class-validator';

export class UpdateUserDto {
  @IsString()
  @IsOptional()
  name: string;

  @IsEmail()
  @IsOptional()
  email: string;

  @IsString()
  @IsOptional()
  password: string;

  // @IsString()
  // @IsOptional()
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
  @Type(() => Number)
  @IsNumber({}, { message: 'department_id must be a valid number' })
  department_id: number;

  @IsOptional()
  @IsString()
  @Matches(/^628\d{7,11}$/, { message: 'phone must start with 628 and contain 10-14 digits' })
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'position_id must be a valid number' })
  position_id?: number;
}
