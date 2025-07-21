import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class CreatePermissionsRoleDto {
  @IsString()
  module: string;

  @IsString()
  actions: string;

  @IsNotEmpty({ message: 'role is required' })
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'role must be a valid number' })
  roleId: number;
}
