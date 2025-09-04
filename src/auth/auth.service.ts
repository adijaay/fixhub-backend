import { Injectable, Req, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import * as ms from 'ms';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private prisma: PrismaService,
  ) { }

  async signIn(data: LoginDto, @Req() req?: Request): Promise<any> {
    const user = await this.usersService.findEmail(data.email);

    if (!user) {
      throw new UnauthorizedException('Email/Password is incorrect');
    }

    if (!(await bcrypt.compare(data.password, user.password))) {
      throw new UnauthorizedException('Email/Password is incorrect');
    }

    if (user.deleted_at) {
      throw new UnauthorizedException('User has been deleted');
    }

    if (user.isActive === false) {
      throw new UnauthorizedException('User is not active');
    }
    
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...result } = user;

    const permission_role = await this.prisma.permission.findMany({
      where: {
        roleId: result.role,
      },
    });
    const permission_per_user = await this.prisma.permissionsPerUser.findMany({
      where: {
        userId: result.id,
      },
    });

    const allPermissions = [...permission_role, ...permission_per_user];

    // Struktur data yang mengelompokkan module dan actions
    const permissionMap = allPermissions.reduce(
      (
        acc: Record<string, Set<string>>,
        item: { module: string; actions: string | string[] },
      ) => {
        const { module, actions } = item;

        // Jika module belum ada di acc, buat entry baru
        if (!acc[module]) {
          acc[module] = new Set(); // Gunakan Set agar tidak ada duplikasi action
        }

        // Pastikan actions berupa array (misalnya dari string "c,r,u" jadi ["c", "r", "u"])
        if (typeof actions === 'string') {
          actions.split(',').forEach((action) => acc[module].add(action));
        } else if (Array.isArray(actions)) {
          actions.forEach((action) => acc[module].add(action));
        }

        return acc;
      },
      {},
    );

    // Ubah dari object ke array yang lebih rapi
    const permissions = Object.entries(permissionMap).map(
      ([module, actions]) => ({
        module,
        actions: Array.from(actions), // Ubah Set menjadi array
      }),
    );

    let department = null;
    if (result.department_id) {
      department = await this.prisma.mD_Owner.findUnique({
        where: {
          id: result.department_id,
        },
        include: {
          parent: true,
        },
      });
    }

    const payload = {
      name: result.name,
      user_id: result.id,
      email: result.email,
      roleId: result.role,
      roleName: result.Role?.name,
      permission: permissions,
      phone: result.phone || null,
      department: department || null,
    };

    const expiresIn = process.env.EXP_JWT_ACCESS || '1h';
    const validUntil = new Date(Date.now() + ms(expiresIn));

    const token = await this.jwtService.signAsync(payload);

    await this.prisma.jWTToken.create({
      data: {
        userId: user.id,
        roleId: user.role,
        token,
        validUntil,
      },
    });

    const userWithRoleName = { ...result, roleName: payload.roleName };

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { Role, ...resultWithoutRole } = userWithRoleName;

    const userIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    if (userIp) {
      await this.prisma.logs.create({
        data: {
          item_type: 'system',
          userId: user.id,
          action_type: `login from ip: ${userIp}`,
        },
      });
    }

    return {
      status: 'true',
      access_token: token,
      user: resultWithoutRole,
    };
  }

  // async validateUser(username: string, pass: string): Promise<any> {
  //   const user = await this.usersService.findUsername(username);
  //   if (user && user.password === pass) {
  //     // eslint-disable-next-line @typescript-eslint/no-unused-vars
  //     const { password, ...result } = user;
  //     return result;
  //   }
  //   return null;
  // }

  async checkToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
      });
      payload.valid = true;
      return payload;
    } catch (e) {
      return e.message;
    }
  }
}
