// import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

// export class AssociatedItemDto {
//   @IsOptional()
//   item_type?: string;
// }

export class CreateDocumentDto {
  @IsString()
  @IsNotEmpty()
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
  @Transform(({ value }) => value === '1' || value === 1 || value === true) // Mengubah `1` atau `true` menjadi `true`, lainnya menjadi `false`
  @IsBoolean()
  isPublic?: boolean;

  // @IsOptional()
  // @IsEnum(OwnerType, { message: 'owner must be one of: GDPA, GDSS, SPBE, SBU' })
  // owner: OwnerType;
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
