import { IsEmail, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class LoginDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsNotEmpty()
  password: string;

  @ValidateIf(() => process.env.ENVIRONMENT !== 'dev')
  @IsString()
  @IsNotEmpty()
  recaptchaToken?: string;
}
