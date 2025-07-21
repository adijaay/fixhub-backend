import { Controller } from '@nestjs/common';
import { ChangeHistoryService } from './change-history.service';

@Controller('changes/change-history')
export class ChangeHistoryController {
  constructor(private readonly changeHistoryService: ChangeHistoryService) {}
}
