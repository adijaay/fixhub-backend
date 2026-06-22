import {
  Body,
  Controller,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { SearchQueryDTO } from './dto/search-query.dto';
import { SopAssistantService } from './sop-assistant.service';

@Controller('sop-assistant')
export class SopAssistantController {
  constructor(private readonly sopAssistantService: SopAssistantService) {}

  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  // @Permission(ModuleConstantKey.sop_assistant, 'r')
  @Post('search')
  async search(@Body() query: SearchQueryDTO) {
    try {
      const result = await this.sopAssistantService.searchAndAnalyze(query);
      return {
        statusCode: 200,
        message: 'Pencarian berhasil',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error searching SOP references');
    }
  }
}
