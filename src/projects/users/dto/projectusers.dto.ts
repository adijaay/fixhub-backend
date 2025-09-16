import { Transform } from "class-transformer"
import { IsIn, IsNumber, IsOptional, IsString } from "class-validator"

export const allowedRoles = [
    "Program Manager Owner",
    "Program Manager Executor / Project Manager",
    "Project Manager",
    "Co-Project Manager",
    "Co-Project Manager / Junior Project Manager",
    "Junior Technical Project Manager",
    "Technical Writer",
    "Supervisor",
    "PMO",
    "Engineer",
    "Business Analyst",
    "Solution Analyst"
];

export class ProjectUsersDTO {
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'userId must be a valid number' })
    userId: number

    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'projectId must be a valid number' })
    projectId: number

    // @IsOptional()
    // @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    // @IsNumber({}, { message: 'roleProjectId must be a valid number' })
    // roleProjectId: number

    @IsString()
    @IsIn(allowedRoles, { message: 'role must be one of the predefined roles' })
    role: string;

    @IsOptional()
    weight?: number;
}