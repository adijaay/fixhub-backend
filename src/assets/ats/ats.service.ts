import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as dayjs from 'dayjs';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as sanitizeHtml from 'sanitize-html';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';

@Injectable()
export class AtsService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
  ) {}

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [
        { name: { contains: data.search } },
        { owner_name: { contains: data.search } },
        { no_spk: { contains: data.search } },
      ];
    }

    if (data.status) {
      const status = data.status == 1 ? true : false;
      where.status = status;
    }

    if (data.owner_id) {
      where.owner_id = Number(data.owner_id);
    }

    if (data.vendor_id) {
      where.vendor_id = Number(data.vendor_id);
    }

    if (data.startDate && data.endDate) {
      where.created_at = {
        gte: new Date(data.startDate),
        lte: new Date(
          new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
        ),
      };
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'created_at';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.aTS.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.aTS.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async findOne(id: number) {
    return await this.prisma.aTS.findUnique({
      where: { id },
      include: {
        vendor: true,
        ATS_DocsRelated: { include: { document: true } },
        ATS_RAB: true,
      },
    });
  }

  async create(data: any, documents?: Express.Multer.File[], logs?: any) {
    if (data.rab_content) {
      try {
        JSON.parse(data.rab_content);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (error) {
        throw new BadRequestException(
          'rab_content must be a valid JSON string',
        );
      }
    }

    const prisma = this.prisma;

    data.desc = sanitizeHtml(data.desc, {
      allowedTags: [
        'b',
        'i',
        'em',
        'strong',
        'a',
        'ul',
        'ol',
        'li',
        'p',
        'br',
        'blockquote',
        'h1',
        'h2',
        'h3',
      ],
      allowedAttributes: {
        a: ['href', 'target'],
      },
      disallowedTagsMode: 'discard',
    });

    let vendor = null;
    if (data.vendor_id) {
      vendor = await this.prisma.supplier.findUnique({
        where: {
          id: data.vendor_id,
        },
      });
      if (!vendor) {
        throw new NotFoundException(
          `vendor with ID ${data.vendor_id} not found`,
        );
      }
      delete data.vendor_id;
    }

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: { id: data.owner_id },
        });
        if (!owner) {
          throw new BadRequestException(
            'Owner #' + data.owner_id + ' not found',
          );
        }
        delete data.owner_id;
      }

      const existingAts = await tx.aTS.findFirst({
        where: {
          name: data.name,
        },
      });

      if (existingAts) {
        throw new BadRequestException(
          'ATS name: ' + data.name + ' already exists',
        );
      }

      const asset = await tx.asset.create({
        data: {
          name: data.name,
          item_type: Table.ats,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      const result = await tx.aTS.create({
        data: {
          name: data.name,
          value_normal: data.value_normal,
          value: data.value,
          desc: data.desc,
          no_spk: data.no_spk,
          start_date: data.start_date,
          expiration_date: data.expiration_date,
          status: data.status,
          owner_name: owner?.name || null,
          ...(owner && {
            owner: {
              connect: { id: owner.id },
            },
          }),
          ...(asset && {
            asset: {
              connect: { id: asset.id },
            },
          }),
          ...(vendor && {
            vendor: {
              connect: { id: vendor.id },
            },
          }),
        },
        include: {
          vendor: true,
          ATS_DocsRelated: {
            include: {
              document: true,
            },
          },
        },
      });

      if (documents && documents.length > 0) {
        await this.handleDocuments(
          documents,
          result.id,
          logs?.userId,
          tx,
          owner,
        );
      }

      if (data.rab_content && data.rab_content.trim() !== '') {
        await tx.aTS_RAB.create({
          data: {
            ats_id: result.id,
            content: data.rab_content,
          },
        });
      }

      const fullResult = await tx.aTS.findUnique({
        where: {
          id: result.id,
        },
        include: {
          vendor: true,
          ATS_DocsRelated: {
            include: {
              document: true,
            },
          },
          ATS_RAB: true,
        },
      });

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          fullResult,
          logs.userId,
          tx,
        );
      }
      return fullResult;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const docs_relateds = await tx.aTS_DocsRelated.findMany({
        where: {
          atsId: id,
        },
        include: {
          document: true,
        },
      });

      for (const docs_related of docs_relateds) {
        const filePath = path.join(
          process.cwd(),
          'public',
          'assets',
          'documents',
          docs_related.document.filepath,
        );

        try {
          await fs.unlink(filePath);
        } catch (err) {
          logger.error(err);
        }

        const doc = await tx.documents.delete({
          where: {
            id: docs_related.docId,
          },
        });

        if (doc.assetId) {
          await tx.asset.delete({
            where: {
              id: doc.assetId,
            },
          });
        }
      }

      const result = await tx.aTS.delete({
        where: {
          id,
        },
      });

      await tx.asset.delete({
        where: {
          id: result.asset_id,
        },
      });

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          result,
          logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async update(
    id: number,
    data: any,
    documents?: Express.Multer.File[],
    logs?: any,
  ) {
    if (data.rab_content) {
      try {
        JSON.parse(data.rab_content);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (error) {
        throw new BadRequestException(
          'rab_content must be a valid JSON string',
        );
      }
    }

    data.desc = sanitizeHtml(data.desc, {
      allowedTags: [
        'b',
        'i',
        'em',
        'strong',
        'a',
        'ul',
        'ol',
        'li',
        'p',
        'br',
        'blockquote',
        'h1',
        'h2',
        'h3',
      ],
      allowedAttributes: {
        a: ['href', 'target'],
      },
      disallowedTagsMode: 'discard',
    });

    let vendor = null;
    if (data.vendor_id) {
      vendor = await this.prisma.supplier.findUnique({
        where: {
          id: data.vendor_id,
        },
      });
      if (!vendor) {
        throw new NotFoundException(
          `Vendor with ID ${data.vendor_id} not found`,
        );
      }
      delete data.vendor_id;
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });
        if (!owner) {
          throw new BadRequestException(
            'Owner #' + data.owner_id + ' not found',
          );
        }
        delete data.owner_id;
      }

      const numericFields = ['value_normal', 'value', 'no_spk'];
      numericFields.forEach((field) => {
        if (data[field] === '') {
          data[field] = null;
        }
      });

      if (data.expiration_date === '') {
        data.expiration_date = null;
      }

      const existingAts = await tx.aTS.findFirst({
        where: {
          name: data.name,
        },
      });

      if (existingAts && existingAts.id !== id) {
        throw new BadRequestException(
          'ATS name: ' + data.name + ' already exists',
        );
      }

      let vendorUpdate = {};
      if (vendor) {
        vendorUpdate = {
          vendor: {
            connect: { id: vendor.id },
          },
        };
      } else {
        vendorUpdate = {
          vendor: {
            disconnect: true,
          },
        };
      }

      let ownerUpdate = {};

      if (owner) {
        ownerUpdate = {
          owner: {
            connect: { id: owner.id },
          },
        };
      } else {
        ownerUpdate = {
          owner: {
            disconnect: true,
          },
        };
      }

      const result = await tx.aTS.update({
        where: {
          id,
        },
        data: {
          name: data.name,
          value_normal: data.value_normal,
          value: data.value,
          desc: data.desc,
          no_spk: data.no_spk,
          start_date: data.start_date,
          expiration_date: data.expiration_date,
          status: data.status,
          owner_name: owner?.name || null,
          ...ownerUpdate,
          ...vendorUpdate,
        },
        include: {
          vendor: true,
          ATS_DocsRelated: {
            include: {
              document: true,
            },
          },
        },
      });

      if (!documents || documents.length === 0) {
        const relatedDocs = await tx.aTS_DocsRelated.findMany({
          where: {
            atsId: result.id,
          },
          include: {
            document: true,
          },
        });

        for (const doc of relatedDocs) {
          const filePath = path.join(
            process.cwd(),
            'public',
            'assets',
            'documents',
            doc.document.filepath,
          );

          try {
            await fs.unlink(filePath);
          } catch (err) {
            logger.error(err);
          }
        }

        await tx.aTS_DocsRelated.deleteMany({
          where: {
            atsId: result.id,
          },
        });
      } else {
        const relatedDocs = await tx.aTS_DocsRelated.findMany({
          where: {
            atsId: result.id,
          },
          include: {
            document: true,
          },
        });

        for (const doc of relatedDocs) {
          const filePath = path.join(
            process.cwd(),
            'public',
            'assets',
            'documents',
            doc.document.filepath,
          );

          try {
            await fs.unlink(filePath);
          } catch (err) {
            logger.error(err);
          }
        }

        await tx.aTS_DocsRelated.deleteMany({
          where: {
            atsId: result.id,
          },
        });

        await this.handleDocuments(
          documents,
          result.id,
          logs?.userId,
          tx,
          owner,
        );
      }

      if (data.rab_content && data.rab_content.trim() !== '') {
        const existingRab = await tx.aTS_RAB.findUnique({
          where: {
            ats_id: result.id,
          },
        });

        if (existingRab) {
          // Update existing ATS_RAB
          await tx.aTS_RAB.update({
            where: {
              ats_id: result.id,
            },
            data: {
              content: data.rab_content,
            },
          });
        } else {
          // Create new ATS_RAB
          await tx.aTS_RAB.create({
            data: {
              ats_id: result.id,
              content: data.rab_content,
            },
          });
        }
      }

      if (logs) {
        await this.logService.updateLog(
          result.id,
          logs.item_type,
          existingAts,
          result,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.aTS.findUnique({
        where: {
          id: result.id,
        },
        include: {
          vendor: true,
          ATS_DocsRelated: {
            include: {
              document: true,
            },
          },
        },
      });

      return fullResult;
    });

    return transaction;
  }

  //   async exportData(data?: any) {}

  private async handleDocuments(
    documents: Express.Multer.File[],
    ats_id: number,
    userId: number | undefined,
    tx: Prisma.TransactionClient,
    owner?: any,
  ) {
    for (const document of documents) {
      try {
        const fileUrl = this.uploadService.getFileUrl(document);
        const fileName = document.originalname;

        const asset = await tx.asset.create({
          data: {
            name: fileName,
            item_type: 'ats_docs',
            owner_id: owner?.id || null,
            owner_name: owner?.name || null,
          },
        });

        const uploadedDocument = await tx.documents.create({
          data: {
            name: fileName,
            isPublic: true,
            filename: fileName,
            filepath: fileUrl,
            assetId: asset.id,
          },
        });

        const log = {
          item_type: Table.ats,
          userId: userId,
        };

        await this.logService.createLog(
          log.item_type,
          uploadedDocument,
          log.userId,
          tx,
        );

        await tx.aTS_DocsRelated.create({
          data: {
            atsId: ats_id,
            docId: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
  }

  async getATSExpiringInDays(days: number) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return await this.prisma.aTS.findMany({
      where: {
        expiration_date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });
  }

  async getExpiringATS(): Promise<{
    in7Days: any[];
    in14Days: any[];
    in30Days: any[];
  }> {
    const in7Days = await this.getATSExpiringInDays(7);
    const in14Days = await this.getATSExpiringInDays(14);
    const in30Days = await this.getATSExpiringInDays(30);

    return {
      in7Days,
      in14Days,
      in30Days,
    };
  }

  async updateStatusExpired() {
    const statusInactive = false;
    const statusActive = true;
    const now = new Date();

    const ats = await this.prisma.aTS.findMany({
      where: {
        expiration_date: {
          lt: now,
        },
        status: statusActive,
      },
    });

    if (ats.length > 0) {
      // return ats;
      await this.prisma.aTS.updateMany({
        where: {
          expiration_date: {
            lt: now,
          },
          status: statusActive,
        },
        data: {
          status: statusInactive,
        },
      });
    }
  }

  // async getRAbContentExpiringInDays(days = 7) {
  //   const today = dayjs();
  //   const targetDate = today.add(days, 'day');

  //   // const rabList = await this.prisma.aTS_RAB.findMany();
  //   const rabList = await this.prisma.aTS_RAB.findMany({
  //     include: {
  //       ats: true,
  //     },
  //   });

  //   // Filter item yang end_date-nya H-7
  //   const expiringItems = rabList.flatMap((rab) => {
  //     let content: any[] = [];
  //     try {
  //       const contentString = rab.content.toString();
  //       content = JSON.parse(contentString);
  //       // return content;
  //     } catch {
  //       return [];
  //     }

  //     return content
  //       .filter((item) => {
  //         if (item.end_date) {
  //           const endDate = dayjs(item.end_date);
  //           return endDate.isAfter(today) && endDate.isBefore(targetDate);
  //         }
  //         return false;
  //       })
  //       .map((item) => ({
  //         ats_id: rab.ats_id,
  //         ats: rab.ats,
  //         ...item,
  //       }));
  //   });

  //   return expiringItems;
  // }
  async getRAbContentExpiringInDays(days = 7) {
    const targetDate = dayjs().add(days, 'day').startOf('day');

    const rabList = await this.prisma.aTS_RAB.findMany({
      include: {
        ats: true,
      },
    });

    const expiringItems = rabList.flatMap((rab) => {
      let content: any[] = [];
      try {
        content = JSON.parse(rab.content.toString());
      } catch {
        return [];
      }

      return content
        .filter((item) => {
          if (item.end_date) {
            const endDate = dayjs(item.end_date).startOf('day');
            return endDate.isSame(targetDate);
          }
          return false;
        })
        .map((item) => ({
          ats_id: rab.ats_id,
          ats: rab.ats,
          ...item,
        }));
    });

    return expiringItems;
  }
}
