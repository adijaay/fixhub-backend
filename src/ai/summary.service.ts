import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class SummaryService {
  private readonly API_URL =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
  private readonly API_KEY: string;

  constructor(private readonly configService: ConfigService) {
    this.API_KEY = this.configService.get<string>('API_KEY_GEMINI');
  }

  async generateSummary(text: string) {
    try {
      const response = await axios.post(`${this.API_URL}?key=${this.API_KEY}`, {
        contents: [{ parts: [{ text }] }],
      });

      const summary = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      let htmlString = summary;

      htmlString = htmlString.replace('``html\n', '').replace('`', '');
      htmlString = htmlString.replace('```', '');

      htmlString = htmlString.replace(/\\n/g, '');
      return {
        status: 'success',
        data: htmlString,
      };
    } catch (error) {
      console.log(error);
      throw new HttpException(
        'Gagal mendapatkan summary dari AI',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
