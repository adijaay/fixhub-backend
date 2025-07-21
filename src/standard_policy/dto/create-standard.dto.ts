import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateStandardDTO {
  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsString()
  type: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'categoriesId must be a valid number' })
  categoriesId: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'authorId must be a valid number' })
  author_id: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'status must be a valid number 1/0' })
  status: number;

  @IsOptional()
  @IsString()
  link: string;
}
