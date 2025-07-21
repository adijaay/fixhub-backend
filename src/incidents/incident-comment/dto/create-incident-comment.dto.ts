import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber } from 'class-validator';

export class CreateIncidentCommentDto {
  @IsNotEmpty({ message: 'Comment is required' })
  comment: string;

  @IsNotEmpty({ message: 'Incident ID is required' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Incident ID must be a valid number' })
  incident_id: number;

  userId?: number;
}
