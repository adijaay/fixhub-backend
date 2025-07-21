import { IsNotEmpty } from 'class-validator';

export class CreateChangeComment {
  @IsNotEmpty({ message: 'Comment is required' })
  comment: string;

  @IsNotEmpty({ message: 'Incident ID is required' })
  change_id: number;

  userId?: number;
}
