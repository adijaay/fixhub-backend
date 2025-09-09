import { Type } from 'class-transformer';
import { IsArray, ValidateNested, ArrayMinSize } from 'class-validator';
import { CreateUserDetailsDto } from './create-details.dto';

export class CreateUserDetailsBulkDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateUserDetailsDto)
    @ArrayMinSize(1, { message: 'At least one user detail is required' })
    details: CreateUserDetailsDto[];
}
