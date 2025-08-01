import { Body, Controller, Post } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { CreateWhatsappDto } from './dto/create-whatsapp.dto';

@Controller('whatsapp')
export class WhatsappController {
  constructor(private readonly whatsappService: WhatsappService) { }

  @Post('send')
  async sendMessage(@Body() dto: CreateWhatsappDto) {
    return this.whatsappService.sendMessage(dto.number, dto.message);
  }
}
