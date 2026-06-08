import { IsEmail, IsNotEmpty } from 'class-validator';

export class ForgotPasswordDto {
  @IsNotEmpty({ message: 'Email tidak boleh kosong' })
  @IsEmail({}, { message: 'Email harus valid' })
  email: string;

  @IsNotEmpty({ message: 'Nomor pegawai (NP) tidak boleh kosong' })
  np: string;
}
