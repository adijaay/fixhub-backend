import { Transform, Type } from "class-transformer";
import { IsArray, IsDate, IsIn, IsNumber, IsOptional, IsString } from "class-validator";

export class UpdateNDGenDTO {
    @IsOptional()
    @IsString()
    title?: string;

    @IsOptional()
    description?: string;

    @IsOptional()
    @IsIn(['signed', 'unsigned'], {
        message: 'status must be one of: signed, unsigned',
    })
    status?: string;

    @IsOptional()
    @IsIn(['document', 'surat_penugasan'], {
        message: 'document_type must be one of: document, surat_penugasan',
    })
    document_type: string;

    @IsOptional()
    @IsString()
    document_number?: string;
    
    @IsOptional()
    @Type(() => Date)
    @IsDate()
    doc_created_at?: Date

    @IsOptional()
    @Transform(({ value }) => {
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch {
                return [];
            }
        }
        return value;
    })
    @IsArray()
    @IsNumber({}, { each: true })
    deletedDocIds?: number[];
}