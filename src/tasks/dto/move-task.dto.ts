import { IsString, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class MoveTaskDto {
  @IsString()
  status: string;

  @Type(() => Number)
  @IsNumber()
  order: number;
}
