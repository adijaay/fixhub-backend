import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';

@Injectable()
export class UserRateLimiterService {
    constructor(private prisma: PrismaService) { }

    async checkUserRateLimit(email: string, maxAttempts: number = 3, windowMinutes: number = 30): Promise<boolean> {
        const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);

        const recentAttempts = await this.prisma.loginAttempts.count({
            where: {
                email: email,
                success: false,
                attemptedAt: {
                    gte: windowStart,
                },
            },
        });

        return recentAttempts >= maxAttempts;
    }

    async isUserLocked(email: string): Promise<{ locked: boolean; lockedUntil?: Date }> {
        const user = await this.prisma.user.findUnique({
            where: { email },
            select: { lockedUntil: true },
        });

        if (user?.lockedUntil && user.lockedUntil > new Date()) {
            return { locked: true, lockedUntil: user.lockedUntil };
        }

        return { locked: false };
    }

    async lockUser(email: string, lockDurationMinutes: number = 60): Promise<void> {
        const lockedUntil = new Date(Date.now() + lockDurationMinutes * 60 * 1000);

        await this.prisma.user.update({
            where: { email },
            data: { lockedUntil, isActive: false },
        });
    }
}
