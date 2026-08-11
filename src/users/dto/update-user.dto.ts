import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDate, isDate, IsDateString, IsEmail, IsEnum, IsNumber, IsOptional, IsString, Matches } from 'class-validator';

export enum Levels {
  Junior = 'Junior',
  JuniorMiddle = 'Junior-MiddleExp',
  JuniorSenior = 'Junior-SeniorExp',
  Middle = 'Middle',
  MiddleJunior = 'Middle-JuniorExp',
  MiddleSenior = 'Middle-SeniorExp',
  Senior = 'Senior',
  SeniorMiddle = 'Senior-MiddleExp',
  SeniorJunior = 'Senior-JuniorExp',
}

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
    if (value === '' || value === '""' || value == "" || value === "''" || value == 0 || value === null || value === undefined || value === 'null' || value === 'undefined' || value == "null") {
      return undefined;
    }
    return Number(value);
  })
  @IsNumber({}, { message: 'department_id must be a valid number' })
  department_id?: number;

  @IsOptional()
  @IsString()
  @Matches(/^628\d{7,11}$/, { message: 'phone must start with 628 and contain 10-14 digits' })
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
  @IsNumber({}, { message: 'positionId must be a valid number' })
  positionId?: number;

  // @IsBoolean()
  // @IsOptional()
  // @Transform(({ value }) => {
  //   if (typeof value === 'string') {
  //     return value.toLowerCase() === 'true';
  //   }
  //   return Boolean(value);
  // })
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
  // @IsDateString()
  @IsDate()
  contractTo?: Date;

  @IsOptional()
  @IsEnum(['PERMANENT', 'CONTRACT', 'OUTSOURCE'], { message: 'status must be one of the following: PERMANENT, CONTRACT, OUTSOURCE' })
  status?: string;
}
