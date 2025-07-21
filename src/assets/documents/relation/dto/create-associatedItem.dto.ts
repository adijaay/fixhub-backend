import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsNumber, ValidateNested } from 'class-validator';

export class AssociatedItemDto {
  @IsNotEmpty()
  @IsNumber()
  @Type(() => Number)
  documentsId: number;

  @IsNotEmpty()
  @IsNumber()
  @Type(() => Number)
  assetId: number;
  // @IsNumber()
  // @IsNotEmpty()
  // @Type(() => Number)
  // item_id: number;

  // @IsNotEmpty()
  // @IsValidAssetType({
  //   message: 'Invalid item_type',
  // })
  // item_type: string;
}

export class CreateAssociatedItemsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssociatedItemDto) // Apply validation on each item in the array
  associatedItems: AssociatedItemDto[];
}
