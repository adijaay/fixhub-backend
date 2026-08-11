// rate-limiter.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';

@Injectable()
export class RateLimiterService {
    private readonly ipCache: Map<string, { count: number; resetTime: number }> = new Map();

    constructor(private prisma: PrismaService) { }

    async checkIpRateLimit(ip: string, maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000): Promise<boolean> {
        const now = Date.now();
        const cached = this.ipCache.get(ip);

        if (cached) {
            if (now > cached.resetTime) {
                // Reset window
                this.ipCache.set(ip, { count: 1, resetTime: now + windowMs });
                return false;
            } else if (cached.count >= maxAttempts) {
                return true; // Rate limited
            } else {
                cached.count++;
                return false;
            }
        } else {
            this.ipCache.set(ip, { count: 1, resetTime: now + windowMs });
            return false;
        }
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

    // Reset rate limit utk 1 IP
    resetIp(ip: string): boolean {
        return this.ipCache.delete(ip);
    }

    // Reset semua rate limit
    resetAll(): number {
        const count = this.ipCache.size;
        this.ipCache.clear();
        return count;
    }
}
