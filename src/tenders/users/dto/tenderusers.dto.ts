import { Transform } from "class-transformer"
import { IsIn, IsNumber, IsOptional, IsString } from "class-validator"

// export const allowedRoles = [
//     "Program Manager Owner",
//     "Program Manager Executor / Project Manager",
//     "Project Manager",
//     "Co-Project Manager",
//     "Co-Project Manager / Junior Project Manager",
//     "Junior Technical Project Manager",
//     "Technical Writer",
//     "Supervisor",
//     "PMO",
//     "Engineer",
//     "Business Analyst",
//     "Solution Analyst"
// ];

export class TenderUsersDTO {
    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'userId must be a valid number' })
    userId: number

    @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    @IsNumber({}, { message: 'tenderId must be a valid number' })
    tenderId: number

    // @IsOptional()
    // @Transform(({ value }) => (value !== undefined ? parseFloat(value) : value))
    // @IsNumber({}, { message: 'roleProjectId must be a valid number' })
    // roleProjectId: number

    @IsString()
    // @IsIn(allowedRoles, { message: 'role must be one of the predefined roles' })
    role: string;

    @IsOptional()
    @IsString()
    cvLink?: string;

    @IsOptional()
    @IsString()
    linkIjazah?: string;

    @IsOptional()
    @IsString()
    linkSertifikat?: string;

    @IsOptional()
    @IsString()
    linkSk?: string;
}