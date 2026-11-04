// rate-limiter.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';

@Injectable()
export class RateLimiterService {
    constructor(private prisma: PrismaService) {}

    async checkIpRateLimit(ip: string, maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000): Promise<boolean> {
        const windowStart = new Date(Date.now() - windowMs);

        const recentAttempts = await this.prisma.loginAttempts.count({
            where: {
                ip: ip,
                attemptedAt: { gte: windowStart },
            },
        });

        return recentAttempts >= maxAttempts;
    }

    async logFailedAttempt(ip: string, userId?: number): Promise<void> {
        await this.prisma.loginAttempts.create({
            data: {
                ip,
                userId,
                attemptedAt: new Date(),
                success: false,
            },
        });
    }

    async resetIp(ip: string): Promise<{ count: number }> {
        return this.prisma.loginAttempts.deleteMany({
            where: { ip },
        });
    }

    async resetAll(): Promise<{ count: number }> {
        const windowStart = new Date(Date.now() - 15 * 60 * 1000);
        return this.prisma.loginAttempts.deleteMany({
            where: { attemptedAt: { gte: windowStart } },
        });
    }
}
