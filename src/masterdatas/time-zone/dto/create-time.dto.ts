import { IsIn, IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreateTimeDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'], {
    message:
      'day must be one of: senin, selasa, rabu, kamis, jumat, sabtu, minggu',
  })
  day: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/, {
    message: 'start_time must be in the format HH:mm:ss',
  })
  start_time: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/, {
    message: 'end_time must be in the format HH:mm:ss',
  })
  end_time: string;
}
