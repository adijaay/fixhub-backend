import { IsEnum, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { TaskStatus } from '@prisma/client';

export class MoveTaskDto {
  @IsEnum(TaskStatus)
  status: TaskStatus;

  @Type(() => Number)
  @IsNumber()
  order: number;
}
