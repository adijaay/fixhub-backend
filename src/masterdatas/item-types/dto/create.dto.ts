import { IsNotEmpty, IsOptional } from 'class-validator';

export class CreateItemTypeDto {
  @IsNotEmpty({ message: 'Name is required' })
  name: string;

  @IsOptional()
  parent_id: number;

  @IsNotEmpty()
  item_type: string;

  @IsOptional()
  description?: string;
}
