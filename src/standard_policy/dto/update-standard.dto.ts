import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateStandardDTO {
  @IsString()
  @IsOptional()
  title: string;

  @IsString()
  @IsOptional()
  content: string;

  @IsString()
  @IsOptional()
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
  @IsOptional()
  @IsNumber({}, { message: 'status must be a valid number 1/0' })
  status: number;

  @IsOptional()
  @IsString()
  link: string;
}
