import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { Levels } from './update-user.dto';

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

  // @IsOptional()
  // @Type(() => Number)
  // @IsNumber({}, { message: 'role must be a valid number' })
  // role: number; // Removed for security - use dedicated admin endpoint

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

  // @IsBoolean()
  // @IsOptional()
  // @Type(() => Boolean)
  // isActive?: boolean; // Removed for security - use /update-status endpoint

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'availability must be a valid number' })
  availability?: number;

  @IsOptional()
  @IsString()
  @IsEnum(Levels, { message: 'levels must be one of the following: Junior, Junior-MiddleExp, Junior-SeniorExp, Middle, Middle-JuniorExp, Middle-SeniorExp, Senior, Senior-JuniorExp, Senior-MiddleExp' })
  levels?: string;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value.toLowerCase() === 'true';
    }
    return Boolean(value);
  })
  isManualAvail?: boolean;

  @IsOptional()
  @IsDate()
  contractFrom?: Date;

  @IsOptional()
  @IsDate()
  contractTo?: Date;

  @IsEnum(['PERMANENT', 'CONTRACT', 'OUTSOURCE'], { message: 'status must be one of the following: PERMANENT, CONTRACT, OUTSOURCE' })
  status?: string;
}
