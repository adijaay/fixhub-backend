import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class WhatsappService {
    private readonly apiUrl: string;
    private readonly apiKey: string;

    constructor(
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
    ) {
        this.apiUrl = this.configService.get<string>('WHATSAPP_API_URL');
        this.apiKey = this.configService.get<string>('WHATSAPP_API_KEY');
    }

    // async sendMessage(number: string, message: string) {
    //     const payload = { number, message };
    //     const headers = {
    //         'x-api-key': this.apiKey,
    //         'Content-Type': 'application/json',
    //     };

    //     const response = await firstValueFrom(
    //         this.httpService.post(`${this.apiUrl}/send-message`, payload, { headers }),
    //     );

    //     return response.data;
    // }

    async sendMessage(number: string, message: string) {
        const payload = { number, message };
        const headers = {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
        };

        const response = await firstValueFrom(
            this.httpService.post(`${this.apiUrl}/whatsapp/send`, payload, { headers }),
        );

        return response.data;
    }
}
