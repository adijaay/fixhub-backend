import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateClientDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    contact_name?: string;

    @IsOptional()
    @IsString()
    contact_email?: string;
}
