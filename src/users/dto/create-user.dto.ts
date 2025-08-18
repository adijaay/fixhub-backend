import { Type } from 'class-transformer';
import {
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
  @Type(() => Number)
  @IsNumber({}, { message: 'department_id must be a valid number' })
  department_id: number;

  @IsOptional()
  @IsString()
  @Matches(/^628\d+$/, { message: 'phone must start with 628' })
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'position_id must be a valid number' })
  position_id?: number;
}
