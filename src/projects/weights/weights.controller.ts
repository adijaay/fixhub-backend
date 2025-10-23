import { Controller } from '@nestjs/common';
import { WeightService } from './weights.service';

@Controller('weights')
export class WeightsController {
  constructor(private readonly weightsService: WeightService) { }
}
