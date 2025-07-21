// import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

// export class AssociatedItemDto {
//   @IsOptional()
//   item_type?: string;
// }

export class UpdateDocumentDto {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  web_link?: string;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'price must be a valid number' })
  price?: number;

  @IsOptional()
  @Transform(({ value }) => value === '1' || value === 1 || value === true)
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @Transform(({ value }) => (value ? parseFloat(value) : value))
  @IsNumber({}, { message: 'owner_id must be a valid number' })
  owner_id: number;
  // @IsArray()
  // @ValidateNested({ each: true })
  // @Type(() => AssociatedItemDto)
  // @IsOptional()
  // associatedItems?: AssociatedItemDto[];
}
