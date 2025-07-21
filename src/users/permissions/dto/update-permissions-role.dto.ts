import { Transform } from 'class-transformer';
import { IsNumber, IsString } from 'class-validator';

export class UpdatePermissionsRoleDto {
  @IsString()
  module: string;

  @IsString()
  actions: string;

  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'role must be a valid number' })
  roleId: number;
}
