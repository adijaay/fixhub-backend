import { Controller } from '@nestjs/common';
import { ProblemHistoryService } from './problem-history.service';

@Controller('problems/problem-history')
export class ProblemHistoryController {
  constructor(private readonly problemHistoryService: ProblemHistoryService) {}
}
