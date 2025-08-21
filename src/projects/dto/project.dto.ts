import { IsOptional, IsString, IsDate, IsNumber, IsEnum } from 'class-validator';
import { Type, Transform } from 'class-transformer';

// ENUMS
export enum AccountTypeProject {
  Enterprise = 'Enterprise',
  Government = 'Government',
}

export enum TypeOutputProject {
  COTS = 'COTS',
  CUSTOM = 'Customation',
  COTSOnpremise = 'COTS_Onpremise',
  CustomOnpremise = 'Customation_Onpremise',
  Solution = 'Solution',
}

export enum PhaseProject {
  SOLUTIONDESIGNEA = 'Solution_Design_(Presales)_EA',
  SOLUTIONDESIGNGA = 'Solution_Design_(Presales)_GA',
  PoC = 'PoC',
  SSD = 'Solution_Service_Delivery',
  OAM = 'Operational_Maintenance',
  STG = 'Development_from_Scratch_(including_STG)',
}

export enum ValueProject {
  LTE100JT = '≤Rp100Juta',
  GT100LTE300JT = '>Rp100Juta-300Juta/bulan',
  GT300LTE2M = '>Rp300Juta-2Miliar/bulan',
  GT2LTE10M = '>Rp2Miliar-10Miliar/bulan',
  GT10M = '> Rp10Miliar/bulan',
}

export enum RiskLevelProject {
  SMALL = 'SMALL',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export enum FrequencyProject {
  LTE10 = '≤10jam/minggu',
  GT10 = '>10jam/minggu',
  GT16 = '>16jam/minggu',
  GT24 = '>24jam/minggu',
}

export class ProjectDTO {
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
  @IsEnum(RiskLevelProject, { message: 'risk must be SMALL, MEDIUM, or HIGH' })
  risk?: RiskLevelProject;

  @IsOptional()
  @IsEnum(FrequencyProject, { message: 'frequency must be ≤10jam/minggu, >10jam/minggu, >16jam/minggu, >24jam/minggu' })
  frequency?: FrequencyProject;
}
