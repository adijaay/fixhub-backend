import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateStandardDTO {
  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsString()
  type: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'category_id must be a valid number' })
  category_id: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'authorId must be a valid number' })
  author_id: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id?: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'status must be a valid number 1/0' })
  status: number;

  @IsOptional()
  @IsString()
  link: string;

  @IsOptional()
  @IsString()
  document_number?: string;

  @IsOptional()
  @IsDateString()
  effective_date?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'revision must be a valid number' })
  revision?: number;

  @IsOptional()
  @IsDateString()
  revision_date?: string;

  @IsOptional()
  @IsString()
  document_classification?: string;
}
