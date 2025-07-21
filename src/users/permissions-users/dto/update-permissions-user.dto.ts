import { Transform } from 'class-transformer';
import { IsNumber, IsString } from 'class-validator';

export class UpdatePermissionsUserDto {
  @IsString()
  module: string;

  @IsString()
  actions: string;

  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'user must be a valid number' })
  userId: number;
}
