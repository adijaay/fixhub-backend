import { IsNotEmpty, IsNumber } from 'class-validator';

export class CreateIncidentHistoryDto {
  @IsNotEmpty({ message: 'Status is required' })
  status: string;

  @IsNotEmpty({ message: 'Incident ID is required' })
  @IsNumber({}, { message: 'Incident ID must be a valid number' })
  incidentId: number;

  @IsNotEmpty({ message: 'User ID is required' })
  userId?: number;
}
