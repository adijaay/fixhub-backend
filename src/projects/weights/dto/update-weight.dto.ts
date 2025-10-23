import { IsNumber } from "class-validator";

export class UpdateWeightDto {
    @IsNumber()
    weight_value: number;
}