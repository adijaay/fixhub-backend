import { IsNotEmpty, IsString } from 'class-validator';

export class RequestClaimDto {
  @IsNotEmpty()
  @IsString()
  np: string;
}
