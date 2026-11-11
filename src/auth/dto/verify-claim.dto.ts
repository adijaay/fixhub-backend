import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyClaimDto {
  @IsNotEmpty()
  @IsString()
  np: string;

  @IsNotEmpty()
  @IsString()
  code: string;
}
