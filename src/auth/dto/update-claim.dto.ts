import { IsNotEmpty, IsString, IsEmail, MinLength, Matches } from 'class-validator';

export class UpdateClaimDto {
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @MinLength(12)
  @Matches(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
  @Matches(/[a-z]/, { message: 'Password must contain at least one lowercase letter' })
  @Matches(/\d/, { message: 'Password must contain at least one number' })
  @Matches(/[^A-Za-z\d]/, { message: 'Password must contain at least one special character' })
  password: string;

  @IsNotEmpty()
  @IsString()
  confirmPassword: string;
}
