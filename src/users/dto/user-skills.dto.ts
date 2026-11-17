import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

export class UserSkillItemDto {
  @IsNumber()
  skillId: number;

  @IsOptional()
  @IsString()
  proficiency?: string;
}

export class UpsertUserSkillsDto {
  @IsNumber()
  userId: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserSkillItemDto)
  skills: UserSkillItemDto[];
}
