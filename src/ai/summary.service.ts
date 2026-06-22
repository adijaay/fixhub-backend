import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class SummaryService {
  private readonly ai: GoogleGenAI;
  private readonly model = 'gemini-3.5-flash';

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('API_KEY_GEMINI');
    this.ai = new GoogleGenAI({ apiKey });
  }

  async generateSummary(text: string, temperature = 0.3) {
    try {
      const response = await this.ai.models.generateContent({
        model: this.model,
        contents: text,
        config: {
          temperature,
        },
      });

      const summary = response.text;

      if (!summary) {
        throw new Error('No content returned from Gemini');
      }

      // Properly strip markdown code fences
      let htmlString = summary.replace(/```html\n?/g, '').replace(/```\n?/g, '');
      // Do NOT remove \n — it's needed for HTML formatting

      return {
        status: 'success',
        data: htmlString,
      };
    } catch (error) {
      console.error('Gemini API error:', error);
      throw new HttpException(
        'Gagal mendapatkan summary dari AI',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
