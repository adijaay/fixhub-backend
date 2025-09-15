import { IsString } from "class-validator";

export class CreateLocationDto {
  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsString()
  postal_code: string;

  @IsString()
  state: string;

  @IsString()
  address: string;

  @IsString()
  country: string;

  @IsString()
  longitude: string;

  @IsString()
  latitude: string;
}
