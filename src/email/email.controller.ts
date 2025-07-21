import { Controller, Post, Body } from '@nestjs/common';
import { EmailService } from 'src/utils';

@Controller('email')
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Post('send')
  async sendEmail(
    @Body() body: { to: string; subject: string; text: string; html?: string },
  ) {
    const { to, subject, text } = body;
    return this.emailService.sendMail(to, subject, text);
  }
}
