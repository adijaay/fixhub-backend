// dto/project-dashboard-query.dto.ts
import { Type } from 'class-transformer';
import { IsNumber, IsNumberString, IsOptional, IsString } from 'class-validator';

export class ProjectDashboardQueryDto {
    @IsOptional()
    @IsNumberString()
    year?: string;

    @IsOptional()
    @IsNumberString()
    status_id?: string;

    @IsOptional()
    @IsString()
    owner?: string;
}

export class ProjectDashboardBodyDto {
    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    year?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    status_id?: number;

    @IsOptional()
    @IsString()
    account_type?: string;

    @IsOptional()
    @IsString()
    type_output?: string;

    @IsOptional()
    @IsString()
    risk?: string;

    @IsOptional()
    @IsString()
    phase?: string;

    @IsOptional()
    @IsString()
    status?: string;
}

// dto/project-dashboard-response.dto.ts
export class DonutChartData {
    label: string;
    value: number;
    count: number;
}

export class ProjectDashboardResponseDto {
    total_projects: number;
    total_value: number;
    status_chart: DonutChartData[];
    phase_chart: DonutChartData[];
    risk_chart: DonutChartData[];
    type_chart: DonutChartData[];
    account_chart: DonutChartData[];
    value_chart: DonutChartData[];
}
