import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum TypeRegisteredIDs {
  PCI = 'PCI',
  USB = 'USB',
}

export class CreateMDManufacturerDto {
  @IsString()
  name: string;

  @IsString()
  item_manufacturer: string;

  @IsOptional()
  @IsEnum(TypeRegisteredIDs)
  type_registeredIDs?: string;

  @IsOptional()
  // @Type(() => Number)
  // @IsNumber({}, { message: 'registered_IDs must be a valid number' })
  registered_IDs?: string | number;
}
