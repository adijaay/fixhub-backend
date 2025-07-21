import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class CreatePermissionsUserDto {
  @IsString()
  module: string;

  @IsString()
  actions: string;

  @IsNotEmpty({ message: 'user is required' })
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'user must be a valid number' })
  userId: number;
}
