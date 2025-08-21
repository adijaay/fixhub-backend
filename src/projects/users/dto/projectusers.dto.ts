import { Transform } from "class-transformer"
import { IsNumber, IsOptional } from "class-validator"

export class ProjectUsersDTO {

    @IsOptional()
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'userId must be a valid number' })
    userId: number

    @IsOptional()
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'projectId must be a valid number' })
    projectId: number

    @IsOptional()
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'roleProjectId must be a valid number' })
    roleProjectId: number
}