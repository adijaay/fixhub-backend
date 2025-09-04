import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { logger, LogService, UploadService } from 'src/utils';
import { CreateDocumentDto } from './dto/create-document.dto';
import { Table } from 'src/constants';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private uploadService: UploadService,
    private logService: LogService,
  ) { }

  async create(
    data?: CreateDocumentDto,
    document?: Express.Multer.File,
    logs?: any,
  ) {
    let fileUrl: string | null = null;
    let fileName: string | null = null;

    if (document) {
      fileUrl = this.uploadService.getFileUrl(document);
      fileName = document.originalname;
    }

    if (!data.name) {
      data.name = fileName;
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });
        if (!owner) {
          throw new BadRequestException('Owner not found');
        }
      }

      const asset = await tx.asset.create({
        data: {
          name: data.name,
          item_type: Table.documents,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      const result = await tx.documents.create({
        data: {
          ...data,
          filename: fileName,
          filepath: fileUrl,
          assetId: asset.id,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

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
  }

  async findAll(data?: any) {
    const where: any = {
      parent_id: null,
    };

    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
    }

    if (data.owner_id) {
      where.owner_id = Number(data.owner_id);
    }
    if (data.owner_name) {
      where.owner_name = data.owner_name;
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

    const totalItems = await this.prisma.documents.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.documents.findMany({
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
    if (!id) {
      throw new BadRequestException('ID is required');
    }

    const result = await this.prisma.documents.findUnique({
      where: {
        id: id,
      },
      include: {
        documents_associateditem: {
          include: {
            document: true,
            asset: true,
          },
        },
        document_childs: {
          include: {
            detailChild: true,
          },
        },
      },
    });

    return result;
  }

  async findDocumentRelated(id: number) {
    const atsRelated = await this.prisma.aTS_DocsRelated.findMany({
      where: {
        docId: id,
      },
      include: {
        ats: { select: { id: true, name: true } },
      }
    });

    const knowledgeBaseRelated = await this.prisma.knowledge_DocsRelated.findMany({
      where: {
        documentsId: id,
      },
      include: {
        knowledge_base: { select: { id: true, title: true } },
      }
    });

    const standardPolicyRelated = await this.prisma.standar_Policy_DocsRelated.findMany({
      where: {
        documentsId: id,
      },
      include: {
        standards_policy: { select: { id: true, title: true } },
      }
    });

    const crmsPolicyRelated = await this.prisma.cRMS_DocsRelated.findMany({
      where: {
        documentId: id,
      },
      include: {
        changeRequest: { select: { id: true, title: true } },
      }
    });

    const announcementRelated = await this.prisma.announcement_DocsRelated.findMany({
      where: {
        document_id: id,
      },
      include: {
        announcement: { select: { id: true, title: true } },
      }
    });

    const result = {
      ats: atsRelated,
      knowledgeBase: knowledgeBaseRelated,
      standardPolicy: standardPolicyRelated,
      crmsPolicy: crmsPolicyRelated,
      announcement: announcementRelated,
    }

    return result;
  }

  async remove(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.documents.delete({
        where: {
          id: id,
        },
      });

      await tx.asset.delete({
        where: {
          id: result.assetId,
        },
      });

      const filePath = path.join(
        process.cwd(),
        'public',
        'assets',
        'documents',
        result.filepath,
      );

      try {
        await fs.unlink(filePath);
      } catch (err) {
        logger.error(err);
      }

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          logs.old_value,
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
    document?: Express.Multer.File,
    logs?: any,
  ) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const existingDocument = await tx.documents.findUnique({
        where: {
          id: id,
        },
      });
      if (!existingDocument) {
        throw new NotFoundException('Document not found');
      }

      const filePath = path.join(
        process.cwd(),
        'public',
        'assets',
        'documents',
        existingDocument.filepath,
      );

      try {
        await fs.unlink(filePath);
      } catch (err) {
        logger.error(err);
      }

      let fileUrl: string | null = null;
      let fileName: string | null = null;

      if (document) {
        fileUrl = this.uploadService.getFileUrl(document);
        fileName = document.originalname;
      }

      const updateData: any = {
        ...data,
      };

      if (fileName) {
        updateData.filename = fileName;
      }

      if (fileUrl) {
        updateData.filepath = fileUrl;
      }

      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });
        if (!owner) {
          throw new BadRequestException('Owner not found');
        }
        updateData.owner_name = owner.name;
        updateData.owner_id = owner.id;
      }

      const result = await tx.documents.update({
        where: {
          id: id,
        },
        data: updateData,
      });

      await tx.asset.update({
        where: {
          id: result.assetId,
        },
        data: {
          name: result.name,
          owner_name: result.owner_name,
          owner_id: result.owner_id,
        },
      });

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          logs.old_value,
          result,
          logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async findAssociatedItems(id: number) {
    return this.prisma.documents_AssociatedItem.findMany({
      where: {
        documentsId: id,
      },
    });
  }

  async findRelatedDocument(id: number) {
    return this.prisma.documents_RelatedDocument.findMany({
      where: {
        document_parent: id,
      },
      include: {
        detailChild: true,
      },
    });
  }

  async getDocumentFile(id: number) {
    const document = await this.prisma.documents.findUnique({
      where: { id },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    if (!document.isPublic) {
      throw new ForbiddenException('Access denied. Document is not public');
    }

    return document.filepath;
  }

  async findByFilepath(filepath: string) {
    return await this.prisma.documents.findFirst({
      where: {
        filepath: filepath,
      },
    });
  }
}
