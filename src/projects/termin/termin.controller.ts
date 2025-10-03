import { Controller } from '@nestjs/common';
import { TerminService } from './termin.service';

@Controller('termin')
export class TerminController {
  constructor(private readonly terminService: TerminService) {}
}
