import { IsArray, IsNumber, IsOptional, IsString, Min } from "class-validator";
import { Transform } from "class-transformer";

export class SuggestResourcesDto {
  @IsArray()
  @IsNumber({}, { each: true })
  @Transform(({ value }) => value.map(Number))
  requiredSkills: number[];

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  @Transform(({ value }) => value ? value.map(Number) : [])
  requiredPositionIds?: number[];

  @IsOptional()
  @IsString()
  requiredLevel?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Transform(({ value }) => Number(value) || 10)
  limit?: number;
}
