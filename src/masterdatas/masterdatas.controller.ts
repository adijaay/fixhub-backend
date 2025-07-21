import { Controller } from '@nestjs/common';
import { MasterdatasService } from './masterdatas.service';

@Controller('masterdatas')
export class MasterdatasController {
  constructor(private readonly masterdatasService: MasterdatasService) {}
}
