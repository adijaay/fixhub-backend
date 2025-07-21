import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';

@Injectable()
export class PermissionService {
  constructor(private prisma: PrismaService) {}

  async hasPermission(
    userId: number,
    module: string,
    action: string,
  ): Promise<boolean> {
    // Ambil role user dari database
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        Role: {
          include: {
            permissions: true,
          },
        },
        PermissionsPerUser: true,
      },
    });

    if (!user) return false;

    const hasPermission = user.Role.permissions.some((permission) => {
      return (
        permission.module === module && permission.actions.includes(action)
      );
    });

    return hasPermission;
  }
}
