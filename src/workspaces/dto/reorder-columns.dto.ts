import { IsArray, IsInt, ArrayNotEmpty } from 'class-validator';

export class ReorderColumnsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  columnIds: number[];
}
