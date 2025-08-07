import { IsNotEmpty, IsString } from 'class-validator';

export class CreateWhatsappDto {
  @IsString()
  @IsNotEmpty()
  number: string;

  @IsString()
  @IsNotEmpty()
  message: string;
}
