import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { CreateWhatsappDto } from './dto/create-whatsapp.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('whatsapp')
export class WhatsappController {
  constructor(private readonly whatsappService: WhatsappService) { }

  @UseGuards(JwtAuthGuard)
  @Post('send')
  async sendMessage(@Body() dto: CreateWhatsappDto) {
    return this.whatsappService.sendMessage(dto.number, dto.message);
  }
}
