import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from 'src/prisma/prisma.service';
import { handleError, LogService, UploadService } from 'src/utils';
import { CreateUserDto, UpdateUserDto } from './dto';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private uploadService: UploadService,
    private logService: LogService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};

    where.deleted_at = null;
    where.isActive = data?.isActive ?? undefined;

    if (data.deleted === true || data.deleted === 'true') {
      where.deleted_at = { not: null };
    }

    if (data.search) {
      where.OR = [
        { name: { contains: data.search.toLowerCase() } },
        { email: { contains: data.search } },
        { np: { contains: data.search } },
      ];
    }

    if (data.startDate && data.endDate) {
      where.created_at = {
        gte: new Date(data.startDate),
        lte: new Date(
          new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
        ),
      };
    }

    if (data.positionId) {
      where.positionId = {
        contains: data.positionId,
      };
    }

    if (data.details && typeof data.details === "object") {
      where.AND = Object.entries(data.details).map(([key, value]) => {
        if (value === null) {
          // Kondisi 3: cari user yang tidak punya key tersebut
          return {
            User_Detail: {
              none: { key },
            },
          };
        } else if (value === "*" || value === "ANY") {
          // Kondisi 1: cari user yang punya key dengan value apapun
          return {
            User_Detail: {
              some: { key },
            },
          };
        } else {
          // Kondisi 2: cari user yang punya key + value tertentu
          return {
            User_Detail: {
              some: { key, value: String(value) },
            },
          };
        }
      });
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'id';
    const order = data.order === 'desc' ? 'desc' : 'asc';

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.user.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.user.findMany({
      where,
      include: {
        Role: true,
        department: {
          include: {
            parent: true
          }
        },
        User_Detail: true,
        Position: true,
      },
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const itemsWithRoleName = items.map(({ password, Role, ...item }) => ({
      ...item,
      roleName: Role?.name ?? null,
    }));

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: itemsWithRoleName,
    };
  }

  async create(data: CreateUserDto, image?: Express.Multer.File, logs?: any) {
    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: data.email }],
      },
    });

    if (existingUser) {
      throw new BadRequestException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    let roleToAssign = null;
    if (data.role) {
      data.role = Number(data.role);
      roleToAssign = await this.prisma.role.findFirst({
        where: {
          id: data.role,
        },
      });

      if (!roleToAssign) {
        throw new BadRequestException('Role not found');
      }

      delete data.role;
    }

    let deptToAssign = null;
    if (data.department_id) {
      data.department_id = Number(data.department_id);
      deptToAssign = await this.prisma.mD_Owner.findFirst({
        where: {
          id: data.department_id,
        },
      });

      if (!deptToAssign) {
        throw new BadRequestException('Department not found');
      }
    }

    if (data.np) {
      const existingNp = await this.prisma.user.findFirst({
        where: {
          np: data.np,
        },
      });

      if (existingNp) {
        throw new BadRequestException('NP already exists');
      }
    }

    if (data.positionId) {
      const position = await this.prisma.position.findFirst({
        where: {
          id: data.positionId,
        },
      });

      if (!position) {
        throw new BadRequestException('Position not found');
      }
    }

    let imageUrl: string | null = null;
    if (image) {
      imageUrl = this.uploadService.getImgUrl(image);
    }

    try {
      const prisma = this.prisma;

      const transaction = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            // username: data.username,
            name: data.name,
            email: data.email,
            password: hashedPassword,
            role: roleToAssign?.id || null,
            department_id: deptToAssign?.id || null,
            image: imageUrl || null,
            np: data.np || null,
            phone: data.phone || null,
            positionId: data.positionId || null,
            levels: data.levels || null,
            isActive: data.isActive || false,
            availability: data.availability || null,
          },
        });

        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password, ...result } = user;

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        return result;
      });

      return transaction;
    } catch (error) {
      handleError(error, 'Error creating user');
    }
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: id,
      },
      include: {
        Role: true,
        department: {
          include: {
            parent: true
          }
        },
        Position: true,
        User_Detail: true,
      },
    });

    if (user) {
      return {
        ...user,
        // roleName: user.Role?.name,
      };
    }

    return null;
  }

  // Service Method
  async changePassword(id: number, newPassword: string, oldPassword: string) {
    // 1. Ambil user beserta password hash yang ada
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, password: true }
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // 2. Verifikasi password lama
    const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // 3. Hash password baru dan update
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    return this.prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
      select: { id: true, email: true } // Jangan return password
    });
  }


  // async findUsername(username: string) {
  //   const user = await this.prisma.user.findUnique({
  //     where: {
  //       username: username,
  //     },
  //     include: { Role: true },
  //   });
  //   if (user) {
  //     return {
  //       ...user,
  //       roleName: user.Role?.name,
  //     };
  //   }
  //   return null;
  // }

  async getImgUrl(image: string) {
    return '/image/' + image;
  }

  async findByFilepath(filepath: string) {
    return await this.prisma.user.findFirst({
      where: {
        image: filepath,
      },
    });
  }

  async findEmail(email: string) {
    return this.prisma.user.findUnique({
      where: {
        email: email,
      },
      include: {
        Role: true,
      },
    });
  }

  async update(
    id: number,
    data: UpdateUserDto,
    image?: Express.Multer.File,
    logs?: any,
  ) {
    // console.log('data: ', data);
    let imageUrl: string | null = null;

    if (image) imageUrl = this.uploadService.getImgUrl(image);

    let hashedPassword = null;
    if (data.password) hashedPassword = await bcrypt.hash(data.password, 10);

    // if (id && 'role' in data) {
    // delete data.role;
    // }

    let roleToAssign = null;
    if (data.role) {
      data.role = Number(data.role);
      roleToAssign = await this.prisma.role.findFirst({
        where: {
          id: data.role,
        },
      });

      if (!roleToAssign) {
        throw new BadRequestException('Role not found');
      }
      delete data.role;

      await this.prisma.jWTToken.deleteMany({
        where: {
          userId: id,
        },
      });
    }

    let deptToAssign = null;
    if (data.department_id) {
      data.department_id = Number(data.department_id);
      deptToAssign = await this.prisma.mD_Owner.findFirst({
        where: {
          id: data.department_id,
        },
      });

      if (!deptToAssign) {
        throw new BadRequestException('Department not found');
      }
    }

    if (data.np) {
      const existingNp = await this.prisma.user.findFirst({
        where: {
          np: data.np,
          NOT: {
            id: id,
          },
        },
      });

      if (existingNp) {
        throw new BadRequestException('NP already exists');
      }
    }

    if (data.positionId) {
      const position = await this.prisma.position.findFirst({
        where: {
          id: data.positionId,
        },
      });

      if (!position) {
        throw new BadRequestException('Position not found');
      }
    }

    if (data.availability) {
      data.isManualAvail = true;
    }

    if (data.password) delete data.password;

    const updatedData = {
      ...data,
      ...(hashedPassword && { password: hashedPassword }),
      ...(imageUrl && { image: imageUrl }),
      // role: roleToAssign?.id || null,
      ...(roleToAssign && { role: roleToAssign.id }),
      ...(deptToAssign && { department_id: deptToAssign.id }),
      // department_id: deptToAssign?.id || null,
      phone: data.phone || null,
      positionId: data.positionId || null,
      levels: data.levels || null,
      isActive: data.isActive || false,
      availability: data.availability || null,
      isManualAvail: data.isManualAvail || false,
    };

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: {
          id: id,
        },
        data: updatedData,
      });

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...user } = result;

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          logs.old_value,
          user,
          logs.userId,
          tx,
        );
      }

      return result;
    });
    return transaction;
  }

  async updateMyProfile(
    id: number,
    data: UpdateUserDto,
    image?: Express.Multer.File,
    logs?: any,
  ) {
    let imageUrl: string | null = null;

    if (image) imageUrl = this.uploadService.getImgUrl(image);

    let hashedPassword = null;
    if (data.password) hashedPassword = await bcrypt.hash(data.password, 10);

    if (id && 'role' in data) {
      delete data.role;
    }

    let deptToAssign = null;
    if (data.department_id) {
      data.department_id = Number(data.department_id);
      deptToAssign = await this.prisma.mD_Owner.findFirst({
        where: {
          id: data.department_id,
        },
      });

      if (!deptToAssign) {
        throw new BadRequestException('Department not found');
      }
    }

    if (data.np) {
      const existingNp = await this.prisma.user.findFirst({
        where: {
          np: data.np,
          NOT: {
            id: id,
          },
        },
      });

      if (existingNp) {
        throw new BadRequestException('NP already exists');
      }
    }

    if (data.positionId) {
      const position = await this.prisma.position.findFirst({
        where: {
          id: data.positionId,
        },
      });

      if (!position) {
        throw new BadRequestException('Position not found');
      }
    }

    if (data.password) delete data.password;

    const updatedData = {
      ...data,
      ...(hashedPassword && { password: hashedPassword }),
      ...(imageUrl && { image: imageUrl }),
      ...(deptToAssign && { department_id: deptToAssign.id }),
      phone: data.phone || null,
      positionId: data.positionId || null,
    };

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: {
          id: id,
        },
        data: updatedData,
      });

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...user } = result;

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          logs.old_value,
          user,
          logs.userId,
          tx,
        );
      }

      return result;
    });
    return transaction;
  }

  async remove(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      // const user = await tx.user.delete({
      //   where: {
      //     id: id,
      //   },
      // });
      const user = await tx.user.update({
        where: {
          id: id,
        },
        data: {
          deleted_at: new Date(),
        },
      });

      await tx.jWTToken.deleteMany({
        where: {
          userId: id,
        },
      });

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          logs.old_value,
          logs.userId,
          tx,
        );
      }

      return user;
    });

    return transaction;
  }

  async reactivate(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: {
          id: id,
        },
        data: {
          isActive: true,
          deleted_at: null,
          lockedUntil: null,
          failedAttempts: 0,
        },
      });

      await tx.loginAttempts.deleteMany({
        where: {
          userId: id,
        },
      });

      const { password, ...rest } = user;

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          rest,
          logs.userId,
          tx,
        );
      }

      return user;
    });

    return transaction;
  }
}
