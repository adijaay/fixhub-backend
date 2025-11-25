import { Type } from "class-transformer";
import { IsDate, IsIn, IsOptional, IsString } from "class-validator";

export class CreateNDGenDTO {
    @IsOptional()
    @IsString()
    title?: string;

    @IsOptional()
    description?: string;

    @IsIn(['signed', 'unsigned'], {
        message: 'status must be one of: signed, unsigned',
    })
    status?: string;

    @IsOptional()
    @IsString()
    document_number?: string;

    @IsIn(['document', 'surat_penugasan'], {
        message: 'document_type must be one of: document, surat_penugasan',
    })
    document_type: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    doc_created_at?: Date
}