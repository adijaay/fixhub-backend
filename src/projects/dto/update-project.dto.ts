import { IsOptional, IsString, IsDate, IsNumber, IsEnum, IsArray, IsIn } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { AccountTypeProject, FrequencyProject, PhaseProject, ProjectTerminDTO, RiskLevelProject, TypeOutputProject } from './project.dto';

export class UpdateProjectDTO {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    desc?: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    start_date?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    end_date?: Date;

    @IsOptional()
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'value must be a valid number' })
    value?: number;

    @IsOptional()
    @IsEnum(AccountTypeProject, { message: 'account_type must be Enterprise or Government' })
    account_type?: AccountTypeProject;

    @IsOptional()
    @IsEnum(TypeOutputProject, { message: 'type_output must be COTS, Customation, COTS_Onpremise, Customation_Onpremise, Solution' })
    type_output?: TypeOutputProject;

    @IsOptional()
    @IsEnum(PhaseProject, { message: 'phase must be Solution_Design_(Presales)_EA, Solution_Design_(Presales)_GA, PoC, Solution_Service_Delivery, Operational_Maintenance, Development_from_Scratch_(including_STG)' })
    phase?: PhaseProject;

    @IsOptional()
    @IsEnum(RiskLevelProject, { message: 'risk must be LOW, MEDIUM, or HIGH' })
    risk?: RiskLevelProject;

    @IsOptional()
    @IsEnum(FrequencyProject, { message: 'frequency must be lte10, gt10, gt16, gt24, gt32, gte40' })
    frequency?: FrequencyProject;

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
    products?: number[];

    @IsString()
    @IsIn(['cancel', 'on_going', 'done', 'suspend'], {
        message: 'project_status must be one of: cancel, on_going, done, suspend'
    })
    @Transform(({ value }) => {
        if (typeof value !== 'string') return value;
        return value.toLowerCase().trim();
    })
    project_status: string;

    @IsOptional()
    @IsString()
    @IsIn(['cancel', 'on_going', 'done', 'suspend'], {
        message: 'phase_status must be one of: cancel, on_going, done, suspend'
    })
    @Transform(({ value }) => {
        if (typeof value !== 'string') return value;
        return value.toLowerCase().trim();
    })
    phase_status: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    delivery_start?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    delivery_end?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    solution_start?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    solution_end?: Date;

    @IsOptional()
    @IsString()
    remarks?: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    mou_date?: Date;

    @IsOptional()
    mou_number?: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    poc_start?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    poc_end?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    kickoff?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    final_uat?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    go_live?: Date;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    baso_date?: Date;

    @IsOptional()
    baso_number?: string;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    bast_date?: Date;

    @IsOptional()
    bast_number?: string;

    @IsOptional()
    project_number?: string;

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
    clientIds?: number[];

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
    vendorIds?: number[];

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

    @IsOptional()
    @Transform(({ value }) => {
        if (value === '' || value === undefined) {
            return null;
        }
        return Number(value);
    })
    @IsNumber({}, { message: 'client_id must be a valid number' })
    client_id?: number;

    @IsOptional()
    @IsString()
    po_pks_number?: string

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    po_pks_date?: Date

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
    @Type(() => ProjectTerminDTO)
    projectTermins?: ProjectTerminDTO[];
}
