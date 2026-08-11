import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

export class ResetPasswordDto {
  @IsNotEmpty({ message: 'Token tidak boleh kosong' })
  @IsString()
  token: string;

  @IsNotEmpty({ message: 'Password baru tidak boleh kosong' })
  @IsString()
  @MinLength(12, { message: 'Password minimal 12 karakter' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{12,}$/, {
    message: 'Password harus mengandung huruf besar, huruf kecil, angka, dan karakter khusus',
  })
  newPassword: string;

  @IsNotEmpty({ message: 'Konfirmasi password tidak boleh kosong' })
  @IsString()
  confirmPassword: string;
}
