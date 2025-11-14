import { Transform, Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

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
  @IsOptional()
  @IsNumber({}, { message: 'status must be a valid number 1/0' })
  status: number;

  @IsOptional()
  @IsString()
  link: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return value;
  })
  @IsArray()
  @IsNumber({}, { each: true })
  deletedDocIds?: number[];
}
