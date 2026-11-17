import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from 'src/prisma/prisma.service';
import { handleError, logger, LogService, UploadService } from 'src/utils';
import { CreateUserDto, UpdateUserDto } from './dto';
import * as fs from 'fs';
import * as XLSX from 'xlsx';
import { UsersProjectService } from 'src/projects/users/projectusers.service';
import { UpdateUseratSTODto } from './dto/update-sto.dto';

interface XlsxUserData {
  name: string;
  email: string;
  sejak_lulus_s1?: string;
  sejak_lulus_s2?: string;
  pddikti_s1?: string;
  pddikti_s2?: string;
  linkedin?: string;
  pakta_integritas?: string;
}

interface ProcessResult {
  totalRows: number;
  updatedUsers: number;
  createdUsers: number;
  errors: string[];
  skippedRows: number;
}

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
    if (data.status) {
      where.status = data.status;
    }
    if (data.search) {
      where.OR = [
        { name: { contains: data.search.toLowerCase() } },
        { email: { contains: data.search } },
        { np: { contains: data.search } },
      ];
    }

    if (data.department_id) {
      const deptId = Number(data.department_id);
      const owner = await this.prisma.mD_Owner.findUnique({
        where: { id: deptId },
        select: { parent_id: true },
      });
      if (owner && owner.parent_id === null) {
        // It's a division — get all child department IDs
        const children = await this.prisma.mD_Owner.findMany({
          where: { parent_id: deptId },
          select: { id: true },
        });
        const childIds = children.map((c) => c.id);
        where.department_id = { in: [deptId, ...childIds] };
      } else {
        where.department_id = deptId;
      }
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
          return {
            User_Detail: {
              none: { key },
            },
          };
        } else if (value === "*" || value === "ANY") {
          return {
            User_Detail: {
              some: { key },
            },
          };
        } else {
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

    let sortBy = data.sortBy || 'id';
    const order = data.order === 'desc' ? 'desc' : 'asc';

    // Map relation fields to nested orderBy
    let orderByClause: any = { id: order };
    if (sortBy === 'department') {
      orderByClause = { department: { name: order } };
    } else if (sortBy === 'role') {
      orderByClause = { Role: { name: order } };
    } else if (['name', 'email', 'np', 'created_at', 'updated_at', 'isActive'].includes(sortBy)) {
      orderByClause = { [sortBy]: order };
    }

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.user.count({
      where,
    });

    // Count active/inactive ignoring isActive filter (keep other filters)
    const { isActive: _, ...countWhere } = where;
    const [activeCount, inactiveCount] = await Promise.all([
      this.prisma.user.count({ where: { ...countWhere, isActive: true } }),
      this.prisma.user.count({ where: { ...countWhere, isActive: false } }),
    ]);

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
      orderBy: orderByClause,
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
      active_count: activeCount,
      inactive_count: inactiveCount,
      data: itemsWithRoleName,
    };
  }

  async userMinim(data?: any) {
    const where: any = {};

    where.deleted_at = null;
    where.isActive = data?.isActive ?? true;

    if (data.deleted === true || data.deleted === 'true') {
      where.deleted_at = { not: null };
    }

    if (data.status) {
      where.status = data.status;
    }

    if (data.search) {
      where.OR = [
        { name: { contains: data.search.toLowerCase() } },
        { email: { contains: data.search } },
        { np: { contains: data.search } },
      ];
    }

    if (data.department_id) {
      const deptId = Number(data.department_id);
      const owner = await this.prisma.mD_Owner.findUnique({
        where: { id: deptId },
        select: { parent_id: true },
      });
      if (owner && owner.parent_id === null) {
        // It's a division — get all child department IDs
        const children = await this.prisma.mD_Owner.findMany({
          where: { parent_id: deptId },
          select: { id: true },
        });
        const childIds = children.map((c) => c.id);
        where.department_id = { in: [deptId, ...childIds] };
      } else {
        where.department_id = deptId;
      }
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

    let sortBy = data.sortBy || 'name';
    const order = data.order === 'desc' ? 'desc' : 'asc';

    let orderByClause: any = { name: order };
    if (sortBy === 'department') {
      orderByClause = { department: { name: order } };
    } else if (sortBy === 'role') {
      orderByClause = { Role: { name: order } };
    } else if (['name', 'email', 'np', 'created_at', 'updated_at', 'isActive'].includes(sortBy)) {
      orderByClause = { [sortBy]: order };
    }

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.user.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        np: true,

        Role: {
          select: {
            name: true,
          },
        },

        department: {
          select: {
            id: true,
            name: true,
            parent: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },

        // User_Detail: true,
        Position: true,
      },
      skip,
      take: perPage,
      orderBy: orderByClause,
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const itemsWithRoleName = items.map(({ Role, ...item }) => ({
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

  async allSto(data?: any) {
    const where: any = {};

    where.deleted_at = null;
    where.isActive = data?.isActive ?? true;

    if (data.deleted === true || data.deleted === 'true') {
      where.deleted_at = { not: null };
    }

    if (data.status) {
      where.status = data.status;
    }
    
    if (data.search) {
      where.OR = [
        { name: { contains: data.search.toLowerCase() } },
        { email: { contains: data.search } },
        { np: { contains: data.search } },
      ];
    }

    if (data.department_id) {
      const deptId = Number(data.department_id);
      const owner = await this.prisma.mD_Owner.findUnique({
        where: { id: deptId },
        select: { parent_id: true },
      });
      if (owner && owner.parent_id === null) {
        // It's a division — get all child department IDs
        const children = await this.prisma.mD_Owner.findMany({
          where: { parent_id: deptId },
          select: { id: true },
        });
        const childIds = children.map((c) => c.id);
        where.department_id = { in: [deptId, ...childIds] };
      } else {
        where.department_id = deptId;
      }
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

    let sortBy = data.sortBy || 'name';
    const order = data.order === 'desc' ? 'desc' : 'asc';

    let orderByClause: any = { name: order };
    if (sortBy === 'department') {
      orderByClause = { department: { name: order } };
    } else if (sortBy === 'role') {
      orderByClause = { Role: { name: order } };
    } else if (['name', 'email', 'np', 'created_at', 'updated_at', 'isActive'].includes(sortBy)) {
      orderByClause = { [sortBy]: order };
    }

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
      orderBy: orderByClause,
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
            role: data.role || null,
            department_id: deptToAssign?.id || null,
            image: imageUrl || null,
            np: data.np || null,
            phone: data.phone || null,
            positionId: data.positionId || null,
            levels: data.levels || null,
            availability: data.availability || null,
            isManualAvail: data.isManualAvail || false,
            contractFrom: data.contractFrom || null,
            contractTo: data.contractTo || null,
            status: data.status || null,
            isActive: data.isActive ?? false,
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
        ProjectUser: {
          select: {
            id: true,
            role: true,
            weight: true,
            project: {
              select: {
                id: true,
                name: true,
                project_status: true,
                load: true,
              }
            }
          }
        },
        usersBoosters: {
          include: {
            boosterDocs: {
              include: {
                document: true
              }
            }
          }
        },
        User_Skills: {
          include: {
            skill: true
          }
        }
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
    if (!image || image === 'null' || image === 'undefined') return null;
    return '/image/' + image;
  }

  async updateFromSTO(
    id: number,
    data: UpdateUseratSTODto,
    logs?: any,
  ) {
    const prisma = this.prisma;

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

    if (data.isManualAvail == true) {
      data.availability = data.availability;
    } else {
      const availUser = await this.calculateTotalLoadUserPersentase(id);
      data.availability = availUser;
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: {
          id: id,
        },
        data,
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
    // console.log('Update User Data:', data);
    let imageUrl: string | null = null;

    if (image) imageUrl = this.uploadService.getImgUrl(image);

    let hashedPassword = null;
    if (data.password) hashedPassword = await bcrypt.hash(data.password, 10);

    // if (id && 'role' in data) {
    // delete data.role;
    // }

    let deptToAssign = undefined;

    if (data.department_id == null || data.department_id == undefined) {
      deptToAssign = null;
    } else if (data.department_id !== undefined) {
      data.department_id = Number(data.department_id);

      deptToAssign = await this.prisma.mD_Owner.findFirst({
        where: {
          id: data.department_id,
        },
      });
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

    // if (data.availability) {
    //   data.isManualAvail = true;
    // }
    if (data.isManualAvail && data.isManualAvail == true) {
      if (!data.availability) {
        throw new BadRequestException('availability is required when isManualAvail is true');
      }
    }

    if (data.password) delete data.password;

    if (data.isManualAvail == false) {
      const availUser = await this.calculateTotalLoadUserPersentase(id);
      data.availability = availUser;
    }

    const updatedData = {
      ...data,
      ...(hashedPassword && { password: hashedPassword }),
      ...(imageUrl && { image: imageUrl }),
      ...(deptToAssign === null && { department_id: null }),
      ...(deptToAssign && { department_id: deptToAssign.id }),
      phone: data.phone || null,
      positionId: data.positionId || null,
      levels: data.levels || null,
      availability: data.availability || null,
      isManualAvail: data.isManualAvail || false,
      contractFrom: data.contractFrom || null,
      contractTo: data.contractTo || null,
    };

    const prisma = this.prisma;

    // Check if role is changing
    const currentUser = await prisma.user.findUnique({
      where: { id: id },
      select: { role: true },
    });

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: {
          id: id,
        },
        data: updatedData,
      });

      // If role changed, increment tokenVersion AND delete all tokens (force logout)
      if (data.role !== undefined && data.role !== currentUser?.role) {
        await tx.user.update({
          where: { id: id },
          data: { tokenVersion: { increment: 1 } },
        });
        await tx.jWTToken.deleteMany({
          where: { userId: id },
        });
      }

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
      contractFrom: data.contractFrom || null,
      contractTo: data.contractTo || null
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
      const user = await tx.user.delete({
        where: {
          id: id,
        },
      });
      // const user = await tx.user.update({
      //   where: {
      //     id: id,
      //   },
      //   data: {
      //     deleted_at: new Date(),
      //   },
      // });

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

  async unlockUser(id: number, logs?: any) {
    const prisma = this.prisma;

    // Get user email first
    const userBefore = await prisma.user.findUnique({
      where: { id: id },
      select: { email: true },
    });

    if (!userBefore) {
      throw new NotFoundException('User not found');
    }

    const normalizedEmail = userBefore.email.trim().toLowerCase();

    // Get IPs that failed login for this user (by email, case-insensitive)
    const failedAttempts = await prisma.loginAttempts.findMany({
      where: {
        email: { equals: normalizedEmail },
        success: false,
      },
      select: { ip: true },
      distinct: ['ip'],
    });

    const ipsToReset = failedAttempts.map((a) => a.ip);

    const transaction = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: id },
        data: {
          lockedUntil: null,
          failedAttempts: 0,
        },
      });

      // Delete only FAILED login attempts by email (case-insensitive)
      await tx.loginAttempts.deleteMany({
        where: {
          email: { equals: normalizedEmail },
          success: false,
        },
      });

      const { password, ...rest } = user;

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          logs.old_value,
          rest,
          logs.userId,
          tx,
        );
      }

      return user;
    });

    return { user: transaction, ipsToReset };
  }

  async updateStatus(id: number, isActive: boolean, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: id },
        data: { isActive: isActive },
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

  //xlsx
  async processUsersXlsx(filePath: string, logs?: any): Promise<ProcessResult> {
    try {
      // Read XLSX file
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];

      if (!sheetName) {
        throw new BadRequestException('No sheets found in XLSX file');
      }

      const worksheet = workbook.Sheets[sheetName];
      const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, {
        defval: '', // Default value for empty cells
        blankrows: false, // Skip completely blank rows
      });

      // Clean up uploaded file
      fs.unlinkSync(filePath);

      if (jsonData.length === 0) {
        throw new BadRequestException('XLSX file is empty');
      }

      const users: XlsxUserData[] = [];
      const errors: string[] = [];
      let totalValidRows = 0;

      // Process each row dengan handling data kosong
      jsonData.forEach((row, index) => {
        const rowNumber = index + 2; // +2 karena index 0 + header row

        // Skip completely empty rows
        const hasAnyData = Object.values(row).some(value =>
          value && String(value).trim() !== ''
        );

        if (!hasAnyData) {
          return; // Skip empty row silently
        }

        totalValidRows++;

        // Validate required fields
        const validationError = this.validateAndCleanRow(row, rowNumber);
        if (validationError) {
          errors.push(validationError);
          return;
        }

        const userData = this.mapRowToUserData(row);
        if (userData) {
          users.push(userData);
        }
      });

      logger.info(`Total rows processed: ${totalValidRows}, Valid users: ${users.length}`);

      if (users.length === 0) {
        throw new BadRequestException('No valid users found in XLSX file');
      }

      const result = await this.bulkUpsertUsers(users, errors);

      if (logs) {
        await this.logService.createLog(
          "upload xlsx",
          result,
          logs.userId,
        );
      }

      return {
        totalRows: totalValidRows,
        skippedRows: errors.length,
        ...result,
        errors,
      };

    } catch (error) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      throw error;
    }
  }

  private validateAndCleanRow(row: any, rowNumber: number): string | null {
    const email = this.getColumnValue(row, ['Email', 'email', 'EMAIL']);
    const name = this.getColumnValue(row, ['Nama', 'nama', 'Name', 'name']);

    // Check for required fields
    if (!email || email.trim() === '') {
      return `Row ${rowNumber}: Email is required but empty`;
    }

    if (!name || name.trim() === '') {
      return `Row ${rowNumber}: Name is required but empty`;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return `Row ${rowNumber}: Invalid email format (${email})`;
    }

    return null;
  }

  private mapRowToUserData(row: any): XlsxUserData | null {
    try {
      const userData: XlsxUserData = {
        name: this.getColumnValue(row, ['Nama', 'nama', 'Name', 'name']),
        email: this.getColumnValue(row, ['Email', 'email', 'EMAIL']),
        sejak_lulus_s1: this.getColumnValue(row, [
          'Sejak Lulus S1/D4/D3 Tahun & Bulan) Per April 2025',
          'Sejak Lulus S1',
          'lulus_s1',
          'tahun_lulus_s1'
        ]),
        sejak_lulus_s2: this.getColumnValue(row, [
          'Sejak Lulus S2 (Tahun & Bulan) Per April 2025 (Jika Ada)',
          'Sejak Lulus S2',
          'lulus_s2',
          'tahun_lulus_s2'
        ]),
        pddikti_s1: this.getColumnValue(row, [
          'PDDikti S1/D4/D3',
          'PDDikti S1',
          'pddikti_s1',
          'pendidikan_s1'
        ]),
        pddikti_s2: this.getColumnValue(row, [
          'PDDikti S2',
          'pddikti_s2',
          'pendidikan_s2'
        ]),
        linkedin: this.getColumnValue(row, [
          'LinkedIn',
          'linkedin',
          'LinkedIn Profile'
        ]),
        pakta_integritas: this.getColumnValue(row, [
          'Pakta Integritas',
          'pakta_integritas',
          'integrity_pact'
        ])
      };

      return userData;
    } catch (error) {
      return null;
    }
  }

  private getColumnValue(row: any, possibleKeys: string[]): string | null {
    for (const key of possibleKeys) {
      const value = row[key];
      if (value !== undefined && value !== null && value !== '') {
        const stringValue = String(value).trim();
        if (stringValue !== '' && stringValue !== '-' && stringValue !== 'N/A') {
          return stringValue;
        }
      }
    }
    return null;
  }

  private async bulkUpsertUsers(
    users: XlsxUserData[],
    errors: string[],
  ): Promise<{ updatedUsers: number; createdUsers: number; errors: string[] }> {
    let updatedUsers = 0;
    let createdUsers = 0;

    for (const userData of users) {
      try {
        if (!userData.email || !userData.name) {
          errors.push(`Skipped user: Missing email or name`);
          continue;
        }

        // Transaction hanya untuk user creation/update (cepat)
        const userResult = await this.prisma.$transaction(async (prisma) => {
          const existingUser = await prisma.user.findUnique({
            where: { email: userData.email },
            select: { id: true }
          });

          if (existingUser) {
            const user = await prisma.user.update({
              where: { email: userData.email },
              data: {
                name: userData.name,
                updated_at: new Date(),
              }
            });
            return { isNewUser: false, user };
          } else {
            const user = await prisma.user.create({
              data: {
                email: userData.email,
                name: userData.name,
                password: await bcrypt.hash("fixhub123", 10),
                created_at: new Date(),
                updated_at: new Date(),
              }
            });
            return { isNewUser: true, user };
          }
        });

        // Handle details OUTSIDE transaction (tidak critical jika gagal)
        try {
          if (userResult.isNewUser) {
            await this.safeCreateUserDetails(userResult.user.id, userData);
          } else {
            await this.safeUpsertUserDetails(userResult.user.id, userData);
          }
        } catch (detailError) {
          logger.error(`Error processing details for user ${userData.email}:`, detailError);
          // errors.push(`Failed to process details for ${userData.email}: ${detailError.message}`);
        }

        if (userResult.isNewUser) {
          createdUsers++;
        } else {
          updatedUsers++;
        }

      } catch (error) {
        logger.error(`Error processing user ${userData.email}:`, error);
        errors.push(`Failed to process user ${userData.email}: ${error.message}`);
      }
    }

    return { updatedUsers, createdUsers, errors };
  }

  private async safeCreateUserDetails(userId: number, userData: XlsxUserData) {
    const prisma = this.prisma;
    const detailsToCreate = this.prepareUserDetailsData(userId, userData);

    if (detailsToCreate.length > 0) {
      try {
        await prisma.users_Detail.createMany({
          data: detailsToCreate,
          skipDuplicates: true
        });
        logger.info(`Created ${detailsToCreate.length} user details for user ${userId}`);
      } catch (error) {
        logger.error(`Error creating user details for user ${userId}:`, error);
        // Fallback: create one by one
        for (const detail of detailsToCreate) {
          try {
            await prisma.users_Detail.create({ data: detail });
          } catch (individualError) {
            logger.error(`Failed to create detail ${detail.key}:`, individualError);
          }
        }
      }
    }
  }

  private async safeUpsertUserDetails(userId: number, userData: XlsxUserData) {
    const prisma = this.prisma;
    const detailsToUpsert = [
      { key: 'sejak_lulus_s1', value: userData.sejak_lulus_s1 },
      { key: 'sejak_lulus_s2', value: userData.sejak_lulus_s2 },
      { key: 'pddikti_s1', value: userData.pddikti_s1 },
      { key: 'pddikti_s2', value: userData.pddikti_s2 },
      { key: 'linkedin', value: userData.linkedin },
      { key: 'pakta_integritas', value: userData.pakta_integritas },
    ];

    for (const detail of detailsToUpsert) {
      if (detail.value && detail.value.trim() !== '') {
        try {
          await prisma.users_Detail.upsert({
            where: {
              userId_key: {
                userId: userId,
                key: detail.key
              }
            },
            update: {
              value: detail.value.trim(),
              updatedAt: new Date(),
            },
            create: {
              userId: userId,
              key: detail.key,
              value: detail.value.trim(),
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          });
        } catch (error) {
          console.error(`Failed to upsert detail ${detail.key}:`, error);
        }
      }
    }
  }

  private prepareUserDetailsData(userId: number, userData: XlsxUserData) {
    const details = [];

    const fieldMapping = {
      'sejak_lulus_s1': userData.sejak_lulus_s1,
      'sejak_lulus_s2': userData.sejak_lulus_s2,
      'pddikti_s1': userData.pddikti_s1,
      'pddikti_s2': userData.pddikti_s2,
      'linkedin': userData.linkedin,
      'pakta_integritas': userData.pakta_integritas,
    };

    Object.entries(fieldMapping).forEach(([key, value]) => {
      if (value && value.trim() !== '' && value !== '-' && value !== 'N/A') {
        details.push({
          userId: userId,
          key: key,
          value: value.trim(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    });

    logger.info(`Prepared ${details.length} details for user ${userId}:`, details.map(d => d.key));
    return details;
  }

  async calculateTotalLoadUser(userId: number) {
    const projectUsers = await this.prisma.projectUser.findMany({
      where: {
        userId,
        project: {
          project_status: 'on_going'
        }
      },
      select: {
        weight: true,
      },
    });

    return projectUsers.reduce((total, user) => total + user.weight, 0);
  }

  async calculateTotalLoadUserPersentase(userId: number) {
    const totalLoad = await this.calculateTotalLoadUser(userId);
    return (totalLoad / 20) * 100;
  }

  async uploadUserDocument(
    userId: number,
    file: Express.Multer.File,
    type: string,
    logs?: any,
  ) {
    // Check if user exists
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Validate document type
    const validTypes = ['CV', 'IJAZAH', 'SERTIFIKAT', 'SK'];
    if (!validTypes.includes(type)) {
      throw new BadRequestException('Invalid document type');
    }

    // For CV, check if already exists (single file)
    if (type === 'CV') {
      const existingCV = await this.prisma.userDocs.findFirst({
        where: {
          userId,
          type: 'CV',
        },
      });

      if (existingCV) {
        // Delete old document
        await this.prisma.documents.delete({
          where: { id: existingCV.documentId },
        });
        await this.prisma.userDocs.delete({
          where: { id: existingCV.id },
        });
      }
    }

    // Create document record
    const document = await this.prisma.documents.create({
      data: {
        name: file.originalname,
        filename: file.filename,
        filepath: file.path,
      },
    });

    // Create user document relation
    const userDoc = await this.prisma.userDocs.create({
      data: {
        userId,
        documentId: document.id,
        type,
      },
      include: {
        document: true,
      },
    });

    if (logs) {
      await this.logService.createLog(
        logs.item_type,
        { action: `upload_${type.toLowerCase()}`, userId, documentId: document.id },
        logs.userId,
      );
    }

    return userDoc;
  }

  async getUserDocuments(userId: number) {
    // Check if user exists
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const documents = await this.prisma.userDocs.findMany({
      where: { userId },
      include: {
        document: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return documents;
  }

  async deleteUserDocument(documentId: number, logs?: any) {
    // Find the user document
    const userDoc = await this.prisma.userDocs.findUnique({
      where: { id: documentId },
      include: {
        document: true,
      },
    });

    if (!userDoc) {
      throw new NotFoundException('Document not found');
    }

    // Delete document file if exists
    if (userDoc.document.filepath && fs.existsSync(userDoc.document.filepath)) {
      fs.unlinkSync(userDoc.document.filepath);
    }

    // Delete document record
    await this.prisma.documents.delete({
      where: { id: userDoc.documentId },
    });

    // Delete user document relation
    await this.prisma.userDocs.delete({
      where: { id: documentId },
    });

    if (logs) {
      await this.logService.createLog(
        logs.item_type,
        { action: 'delete_document', documentId },
        logs.userId,
      );
    }

    return { success: true };
  }

  // User Skills Management
  async getUserSkills(userId: number) {
    return this.prisma.user_Skills.findMany({
      where: { userId },
      include: { skill: true },
      orderBy: { created_at: 'asc' },
    });
  }

  async upsertUserSkills(userId: number, skills: Array<{ skillId: number; proficiency?: string }>) {
    // Delete existing skills
    await this.prisma.user_Skills.deleteMany({ where: { userId } });

    // Create new skills
    if (skills && skills.length > 0) {
      await this.prisma.user_Skills.createMany({
        data: skills.map(s => ({
          userId,
          skillId: s.skillId,
          proficiency: s.proficiency || null,
        })),
      });
    }

    return this.getUserSkills(userId);
  }

  async removeUserSkill(userId: number, skillId: number) {
    return this.prisma.user_Skills.delete({
      where: { userId_skillId: { userId, skillId } },
    });
  }
}
