import { Injectable } from '@nestjs/common';
import { StatusTicket, TicketType } from '@prisma/client';
import { PrismaService } from 'src/prisma';
import { DonutChartData, ProjectDashboardResponseDto } from './dto/dashboard.dto';
import { getValueRange } from './enums/value-project.enum';
import { ValueProject } from 'src/projects/dto/project.dto';
// import * as dayjs from 'dayjs';

@Injectable()
export class DashboardsService {
  constructor(private prisma: PrismaService) { }

  // async assetData(data?: any) {
  //   const prisma = this.prisma;
  //   const year = data?.year ? Number(data.year) : null;
  //   const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
  //   const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

  //   const yearFilter = year
  //     ? { created_at: { gte: startOfYear, lte: endOfYear } }
  //     : {};
  //   const expiringSoonFilter = {
  //     expiration: {
  //       gte: new Date(),
  //       lte: new Date(new Date().setDate(new Date().getDate() + 30)),
  //     },
  //   };
  //   const expiredFilter = { expiration: { lte: new Date() } };

  //   const owners = await prisma.mD_Owner.findMany({
  //     select: { name: true },
  //   });

  //   // const ownerNames = owners.map((owner) => owner.name);

  //   // Asset Counts
  //   const [
  //     assetCount,
  //     docsCount,
  //     computerStats,
  //     licenseStats,
  //     announcementTotalCount,
  //     knowledgeTotal,
  //   ] = await Promise.all([
  //     prisma.asset.count({ where: yearFilter }),
  //     prisma.documents.count({ where: yearFilter }),
  //     prisma.computers.aggregate({
  //       where: yearFilter,
  //       _count: true,
  //       _sum: { price: true },
  //     }),
  //     prisma.licenses.aggregate({
  //       where: yearFilter,
  //       _count: true,
  //       _sum: { price: true },
  //     }),
  //     prisma.announcement.count(),
  //     prisma.knowledgeBase.count(),
  //   ]);

  //   // Document Ownership Count
  //   const docCountsByOwner = await Promise.all(
  //     owners.map((owner) =>
  //       prisma.documents.count({ where: { ...yearFilter, owner } }),
  //     ),
  //   );

  //   // Computer & License Ownership Counts + Expiring & Expired Counts
  //   const [
  //     computerCountsByOwner,
  //     computerExpiringByOwner,
  //     computerExpiredByOwner,
  //     licenseCountsByOwner,
  //     licenseExpiringByOwner,
  //     licenseExpiredByOwner,
  //     computerPricesByOwner,
  //     licensePricesByOwner,
  //   ] = await Promise.all([
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.computers.count({ where: { ...yearFilter, owner } }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.computers.count({
  //           where: { ...yearFilter, owner, ...expiringSoonFilter },
  //         }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.computers.count({
  //           where: { ...yearFilter, owner, ...expiredFilter },
  //         }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.licenses.count({ where: { ...yearFilter, owner } }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.licenses.count({
  //           where: { ...yearFilter, owner, ...expiringSoonFilter },
  //         }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.licenses.count({
  //           where: { ...yearFilter, owner, ...expiredFilter },
  //         }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.computers.aggregate({
  //           where: { ...yearFilter, owner },
  //           _sum: { price: true },
  //         }),
  //       ),
  //     ),
  //     Promise.all(
  //       owners.map((owner) =>
  //         prisma.licenses.aggregate({
  //           where: { ...yearFilter, owner },
  //           _sum: { price: true },
  //         }),
  //       ),
  //     ),
  //   ]);

  //   // Total Expiring & Expired Assets
  //   const [
  //     computerWillExpire,
  //     computerExpired,
  //     licenseWillExpire,
  //     licenseExpired,
  //   ] = await Promise.all([
  //     prisma.computers.count({
  //       where: { ...yearFilter, ...expiringSoonFilter },
  //     }),
  //     prisma.computers.count({ where: { ...yearFilter, ...expiredFilter } }),
  //     prisma.licenses.count({
  //       where: { ...yearFilter, ...expiringSoonFilter },
  //     }),
  //     prisma.licenses.count({ where: { ...yearFilter, ...expiredFilter } }),
  //   ]);

  //   // Total Price Calculations
  //   const totalPriceComputer = computerStats._sum.price || 0;
  //   const totalPriceLicense = licenseStats._sum.price || 0;
  //   const totalPriceAsset = totalPriceComputer + totalPriceLicense;

  //   // Extract prices per owner
  //   const totalPriceComputerByOwner = computerPricesByOwner.map(
  //     (item) => item._sum.price || 0,
  //   );
  //   const totalPriceLicenseByOwner = licensePricesByOwner.map(
  //     (item) => item._sum.price || 0,
  //   );

  //   // Active/Inactive Announcements & Knowledge Base
  //   const activeAnnouncementsCount = await prisma.announcement.count({
  //     where: { status: 'ACTIVE' },
  //   });
  //   const knowledgeActiveTotal = await prisma.knowledgeBase.count({
  //     where: { status: true },
  //   });

  //   return {
  //     announcement: {
  //       total: announcementTotalCount,
  //       detail: {
  //         active: activeAnnouncementsCount,
  //         inactive: announcementTotalCount - activeAnnouncementsCount,
  //       },
  //     },
  //     knowledge: {
  //       total: knowledgeTotal,
  //       detail: {
  //         active: knowledgeActiveTotal,
  //         inactive: knowledgeTotal - knowledgeActiveTotal,
  //       },
  //     },
  //     asset: {
  //       total: assetCount,
  //       totalValue: totalPriceAsset,
  //       detail: {
  //         docs: {
  //           total: docsCount,
  //           total_gdpa: docCountsByOwner[0],
  //           total_gdss: docCountsByOwner[1],
  //           total_spbe: docCountsByOwner[2],
  //           total_sbu: docCountsByOwner[3],
  //         },
  //         computer: {
  //           total: computerStats._count,
  //           gdpa: computerCountsByOwner[0],
  //           gdss: computerCountsByOwner[1],
  //           spbe: computerCountsByOwner[2],
  //           sbu: computerCountsByOwner[3],
  //           willExpire30Days: computerWillExpire,
  //           willExpire30Days_gdpa: computerExpiringByOwner[0],
  //           willExpire30Days_gdss: computerExpiringByOwner[1],
  //           willExpire30Days_spbe: computerExpiringByOwner[2],
  //           willExpire30Days_sbu: computerExpiringByOwner[3],
  //           expired: computerExpired,
  //           expired_gdpa: computerExpiredByOwner[0],
  //           expired_gdss: computerExpiredByOwner[1],
  //           expired_spbe: computerExpiredByOwner[2],
  //           expired_sbu: computerExpiredByOwner[3],
  //           totalValue: totalPriceComputer,
  //           totalValue_gdpa: totalPriceComputerByOwner[0],
  //           totalValue_gdss: totalPriceComputerByOwner[1],
  //           totalValue_spbe: totalPriceComputerByOwner[2],
  //           totalValue_sbu: totalPriceComputerByOwner[3],
  //         },
  //         licenses: {
  //           total: licenseStats._count,
  //           total_gdpa: licenseCountsByOwner[0],
  //           total_gdss: licenseCountsByOwner[1],
  //           total_spbe: licenseCountsByOwner[2],
  //           total_sbu: licenseCountsByOwner[3],
  //           willExpire30Days: licenseWillExpire,
  //           willExpire30Days_gdpa: licenseExpiringByOwner[0],
  //           willExpire30Days_gdss: licenseExpiringByOwner[1],
  //           willExpire30Days_spbe: licenseExpiringByOwner[2],
  //           willExpire30Days_sbu: licenseExpiringByOwner[3],
  //           expired: licenseExpired,
  //           expired_gdpa: licenseExpiredByOwner[0],
  //           expired_gdss: licenseExpiredByOwner[1],
  //           expired_spbe: licenseExpiredByOwner[2],
  //           expired_sbu: licenseExpiredByOwner[3],
  //           totalValue: totalPriceLicense,
  //           totalValue_gdpa: totalPriceLicenseByOwner[0],
  //           totalValue_gdss: totalPriceLicenseByOwner[1],
  //           totalValue_spbe: totalPriceLicenseByOwner[2],
  //           totalValue_sbu: totalPriceLicenseByOwner[3],
  //         },
  //       },
  //     },
  //   };
  // }

  async assetData2(data?: any) {
    const prisma = this.prisma;

    const year = data?.year ? Number(data.year) : null;
    const owner = data?.owner_id ? Number(data.owner_id) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const yearFilter = year
      ? {
        created_at: {
          gte: startOfYear,
          lte: endOfYear,
        },
      }
      : {};

    const ownerFilter = owner ? { owner_id: owner } : {};

    const combinedFilter = { ...yearFilter, ...ownerFilter };

    // Asset
    const assetCount = await prisma.asset.count({
      where: combinedFilter,
    });
    const docsCount = await prisma.documents.count({
      where: combinedFilter,
    });

    const computerStats = await prisma.computers.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const licenseStats = await prisma.licenses.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const domainStats = await prisma.domains.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const atsStats = await prisma.aTS.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        value: true,
      },
    });

    const computersCount = computerStats._count;
    const totalPriceComputer = computerStats._sum.price || 0;

    const licensesCount = licenseStats._count;
    const totalPriceLicense = licenseStats._sum.price || 0;

    const domainsCount = domainStats._count;
    const totalPriceDomain = domainStats._sum.price || 0;

    const atsCount = atsStats._count;
    const totalPriceAts = atsStats._sum.value || 0;

    const licenseWillExpire = await prisma.licenses.count({
      where: {
        ...combinedFilter,
        expiration: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const computerWillExpire = await prisma.computers.count({
      where: {
        ...combinedFilter,
        expiration: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const domainWillExpire = await prisma.domains.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const atsWillExpire = await prisma.aTS.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const licenseExpired = await prisma.licenses.count({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
    });

    const computerExpired = await prisma.computers.count({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
    });

    const domainExpired = await prisma.domains.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
    });

    const atsExpired = await prisma.aTS.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
    });

    const totalPriceAsset =
      totalPriceLicense + totalPriceComputer + totalPriceDomain + totalPriceAts;

    const totalCountAssetWithoutDoc = computersCount + domainsCount + licensesCount + atsCount;
    const announcementTotalCount = await prisma.announcement.count();
    const activeAnnouncementsCount = await prisma.announcement.count({
      where: { status: 'ACTIVE' },
    });
    const inactiveAnnouncementsCount =
      announcementTotalCount - activeAnnouncementsCount;

    const knowledgeTotal = await prisma.knowledgeBase.count();
    const knowledgeActiveTotal = await prisma.knowledgeBase.count({
      where: {
        status: true,
      },
    });
    const knowledgeInactiveTotal = knowledgeTotal - knowledgeActiveTotal;

    const expiredDomains = await prisma.domains.findMany({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        domain_name: true,
        expiration_date: true,
        price: true,
      },
    });

    const expiredComputers = await prisma.computers.findMany({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        serial_number: true,
        expiration: true,
        price: true,
      },
    });

    const expiredLicenses = await prisma.licenses.findMany({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        serial_number: true,
        expiration: true,
        price: true,
      },
    });

    const expiredAts = await prisma.aTS.findMany({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        expiration_date: true,
        value: true,
      },
    });

    const result = {
      announcement: {
        total: announcementTotalCount,
        detail: {
          active: activeAnnouncementsCount,
          inactive: inactiveAnnouncementsCount,
        },
      },

      knowledge: {
        total: knowledgeTotal,
        detail: {
          active: knowledgeActiveTotal,
          inactive: knowledgeInactiveTotal,
        },
      },

      asset: {
        totalwithoutdoc: totalCountAssetWithoutDoc,
        total: assetCount,
        totalValue: totalPriceAsset,
        detail: {
          docs: {
            total: docsCount,
          },
          computer: {
            total: computersCount,
            willExpire30Days: computerWillExpire,
            expired: computerExpired,
            totalValue: totalPriceComputer,
          },
          domains: {
            total: domainsCount,
            willExpire30Days: domainWillExpire,
            expired: domainExpired,
            totalValue: totalPriceDomain,
          },
          licenses: {
            total: licensesCount,
            willExpire30Days: licenseWillExpire,
            expired: licenseExpired,
            totalValue: totalPriceLicense,
          },
          ats: {
            total: atsCount,
            willExpire30Days: atsWillExpire,
            expired: atsExpired,
            totalValue: totalPriceAts,
          },
          ats_rab: {},
        },
        expired: {
          computer: expiredComputers,
          domains: expiredDomains,
          license: expiredLicenses,
          ats: expiredAts,
        },
      },
    };

    return result;
  }

  // async testatsrab(data?: any) {
  //   const prisma = this.prisma;

  //   const year = data?.year ? Number(data.year) : null;
  //   const owner = data?.owner_id ? Number(data.owner_id) : null;

  //   const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
  //   const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

  //   const yearFilter = year
  //     ? {
  //         created_at: {
  //           gte: startOfYear,
  //           lte: endOfYear,
  //         },
  //       }
  //     : {};

  //   const ownerFilter = owner ? { owner_id: owner } : {};

  //   const combinedFilter = { ...yearFilter, ...ownerFilter };

  //   const atsRabCount = await prisma.aTS_RAB.count({
  //     where: combinedFilter,
  //   });

  //   const expiredAtsRab = await prisma.aTS_RAB.findMany({
  //     where: {
  //       ...combinedFilter,
  //     },
  //   });

  //   const rabList = await this.prisma.aTS_RAB.findMany({
  //     include: {
  //       ats: true,
  //     },
  //   });

  //   const days = data?.days ? Number(data.days) : 7;
  //   const targetDate = dayjs().add(days, 'day').startOf('day');

  //   const expiringItems = rabList.flatMap((rab) => {
  //     let content: any[] = [];
  //     try {
  //       content = JSON.parse(rab.content.toString());
  //     } catch {
  //       return [];
  //     }

  //     return content
  //       .filter((item) => {
  //         if (item.end_date) {
  //           const endDate = dayjs(item.end_date).startOf('day');
  //           return endDate.isSame(targetDate);
  //         }
  //         return false;
  //       })
  //       .map((item) => ({
  //         ats_id: rab.ats_id,
  //         ats: rab.ats,
  //         ...item,
  //       }));
  //   });

  //   return {
  //     total: atsRabCount,
  //     expiring: expiringItems,
  //     expired: expiredAtsRab,
  //   };
  // }

  async ticketData(data?: any) {
    const prisma = this.prisma;

    const year = data?.year ? Number(data.year) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const yearFilter = year
      ? {
        created_at: {
          gte: startOfYear,
          lte: endOfYear,
        },
      }
      : {};

    // Ticket Counts by Type and Status
    const ticketStatuses = ['NEW', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    const ticketDetail = {};
    const incidentDetail = {};
    const problemDetail = {};
    const serviceDetail = {};
    const changeDetail = {};

    for (const status of ticketStatuses) {
      ticketDetail[status] = await prisma.tickets.count({
        where: {
          status: status as StatusTicket,
          ...yearFilter,
        },
      });

      incidentDetail[status] = await prisma.tickets.count({
        where: {
          ...yearFilter,
          type: TicketType.INCIDENT,
          status: status as StatusTicket,
        },
      });

      problemDetail[status] = await prisma.tickets.count({
        where: {
          ...yearFilter,
          type: TicketType.PROBLEM,
          status: status as StatusTicket,
        },
      });

      serviceDetail[status] = await prisma.tickets.count({
        where: {
          ...yearFilter,
          type: TicketType.REQUEST,
          status: status as StatusTicket,
        },
      });

      changeDetail[status] = await prisma.tickets.count({
        where: {
          ...yearFilter,
          type: TicketType.CHANGE,
          status: status as StatusTicket,
        },
      });
    }

    const result = {
      tickets: {
        total: await prisma.tickets.count({
          where: yearFilter,
        }),
        detail: ticketDetail,
      },

      incident: {
        total: await prisma.tickets.count({
          where: {
            ...yearFilter,
            type: TicketType.INCIDENT,
          },
        }),
        detail: incidentDetail,
      },

      problem: {
        total: await prisma.tickets.count({
          where: {
            ...yearFilter,
            type: TicketType.PROBLEM,
          },
        }),
        detail: problemDetail,
      },

      service: {
        total: await prisma.tickets.count({
          where: {
            ...yearFilter,
            type: TicketType.REQUEST,
          },
        }),
        detail: serviceDetail,
      },

      change: {
        total: await prisma.tickets.count({
          where: {
            ...yearFilter,
            type: TicketType.CHANGE,
          },
        }),
        detail: changeDetail,
      },
    };

    return result;
  }

  async projectData(data?: any) {
    const prisma = this.prisma;
    const year = data?.year ? Number(data.year) : null;
    const statusId = data?.status_id ? Number(data.status_id) : null;
    const owner = data?.owner ? String(data.owner) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const filters: any = {};

    if (year) {
      filters.created_at = {
        gte: startOfYear,
        lte: endOfYear,
      };
    }

    if (statusId) {
      filters.status_id = statusId;
    }

    if (owner) {
      filters.owner = owner;
    }

    const projects = await prisma.project.findMany({
      where: filters,
    });

    const totalProjects = projects.length;

    let totalValue = 0;

    for (const project of projects) {
      totalValue += project.value;
    }

    return {
      total_projects: totalProjects,
      total_value: totalValue,

    };
  }

  async projectDashboardData(data?: any): Promise<ProjectDashboardResponseDto> {
    const prisma = this.prisma;
    const year = data?.year ? Number(data.year) : null;
    const statusId = data?.status_id ? Number(data.status_id) : null;
    const owner = data?.owner ? String(data.owner) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const filters: any = {};

    if (year) {
      filters.created_at = {
        gte: startOfYear,
        lte: endOfYear,
      };
    }

    if (data?.phase) filters.phase = data.phase;
    if (data?.risk) filters.risk = data.risk;
    if (data?.status) filters.status = data.status;
    if (data?.account_type) filters.account_type = data.account_type;
    if (data?.type_output) filters.type_output = data.type_output;
    if (data?.frequency) filters.frequency = data.frequency;

    if (statusId) {
      filters.status_id = statusId;
    }

    if (owner) {
      filters.owner = owner;
    }

    // Get filtered projects
    const projects = await prisma.project.findMany({
      where: filters,
    });

    const totalProjects = projects.length;
    let totalValue = 0;

    for (const project of projects) {
      totalValue += project.value || 0;
    }

    // Group by Status using Prisma groupBy
    const statusGroups = await prisma.project.groupBy({
      by: ['project_status'],
      where: filters,
      _count: {
        project_status: true,
      },
      _sum: {
        value: true,
      },
    });

    // Group by Phase
    const phaseGroups = await prisma.project.groupBy({
      by: ['phase'],
      where: {
        ...filters,
        phase: {
          not: null,
        },
      },
      _count: {
        phase: true,
      },
      _sum: {
        value: true,
      },
    });

    // Group by Risk
    const riskGroups = await prisma.project.groupBy({
      by: ['risk'],
      where: {
        ...filters,
        risk: {
          not: null,
        },
      },
      _count: {
        risk: true,
      },
      _sum: {
        value: true,
      },
    });

    // Group by type output
    const typeGroups = await prisma.project.groupBy({
      by: ['type_output'],
      where: {
        ...filters,
        type_output: {
          not: null,
        },
      },
      _count: {
        type_output: true,
      },
      _sum: {
        value: true,
      },
    });

    //Group by account type
    const accountTypeGroups = await prisma.project.groupBy({
      by: ['account_type'],
      where: {
        ...filters,
        account_type: {
          not: null,
        },
      },
      _count: {
        account_type: true,
      },
      _sum: {
        value: true,
      },
    });

    // Group by Value Ranges (Manual grouping since Prisma doesn't support custom ranges)
    const valueRangeMap = new Map<ValueProject, { count: number; totalValue: number }>();

    // Initialize all ranges
    Object.values(ValueProject).forEach(range => {
      valueRangeMap.set(range, { count: 0, totalValue: 0 });
    });

    // Categorize each project into value ranges
    projects.forEach(project => {
      const valueRange = getValueRange(project.value);
      const current = valueRangeMap.get(valueRange);
      if (current) {
        current.count += 1;
        current.totalValue += project.value || 0;
      }
    });

    // Transform data for donut charts
    const statusChart: DonutChartData[] = statusGroups.map(group => ({
      label: group.project_status || 'Unknown',
      value: group._sum.value || 0,
      count: group._count.project_status,
    }));

    const phaseChart: DonutChartData[] = phaseGroups.map(group => ({
      label: group.phase || 'Unknown',
      value: group._sum.value || 0,
      count: group._count.phase,
    }));

    const riskChart: DonutChartData[] = riskGroups.map(group => ({
      label: group.risk || 'Unknown',
      value: group._sum.value || 0,
      count: group._count.risk,
    }));

    const typeChart: DonutChartData[] = typeGroups.map(group => ({
      label: group.type_output || 'Unknown',
      value: group._sum.value || 0,
      count: group._count.type_output,
    }));

    const accountChart: DonutChartData[] = accountTypeGroups.map(group => ({
      label: group.account_type || 'Unknown',
      value: group._sum.value || 0,
      count: group._count.account_type,
    }));

    const valueChart: DonutChartData[] = Array.from(valueRangeMap.entries()).map(([range, data]) => ({
      label: range,
      value: data.totalValue,
      count: data.count,
    }));

    return {
      total_projects: totalProjects,
      total_value: totalValue,
      status_chart: statusChart,
      phase_chart: phaseChart,
      risk_chart: riskChart,
      type_chart: typeChart,
      account_chart: accountChart,
      value_chart: valueChart,
    };
  }

  async getDashboardDonutDataGroupByStatus(data?: any) {
    const prisma = this.prisma;
    const year = data?.year ? Number(data.year) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const filters: any = {};

    if (year) {
      filters.created_at = {
        gte: startOfYear,
        lte: endOfYear,
      };
    }

    // Ambil semua proyek berdasarkan filter tahun
    const projects = await prisma.project.findMany({
      where: filters,
    });

    // Mengelompokkan proyek berdasarkan status
    const groupedData = projects.reduce((acc, project) => {
      const status = project.project_status;
      if (!acc[status]) {
        acc[status] = 0;
      }
      acc[status]++;
      return acc;
    }, {});

    return Object.values(projects);
  }

  async getDashboardByOwner(data?: any) {
    const prisma = this.prisma;
    const year = data?.year ? Number(data.year) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const filters: any = {};

    if (year) {
      filters.created_at = {
        gte: startOfYear,
        lte: endOfYear,
      };
    }

    // Ambil semua proyek dengan aset yang memiliki owner
    const projects = await prisma.project.findMany({
      where: filters,
    });

    // Mengelompokkan proyek berdasarkan owner
    const groupedData = projects.reduce((acc, project) => {

      return acc;
    }, {});

    // Ubah object ke array agar mudah dipakai di frontend
    return Object.values(groupedData);
  }

  async countByStatus() {
    const result = await this.prisma.change_Request.groupBy({
      by: ['status'],
      _count: { status: true },
    });

    const total = await this.prisma.change_Request.count();

    return {
      total,
      perStatus: result.map((r) => ({
        status: r.status,
        count: r._count.status,
      })),
    };
  }

  async assetSummaryData(data?: any) {
    const prisma = this.prisma;

    const year = data?.year ? Number(data.year) : null;
    const owner = data?.owner_id ? Number(data.owner_id) : null;

    const startOfYear = year ? new Date(`${year}-01-01T00:00:00.000Z`) : null;
    const endOfYear = year ? new Date(`${year}-12-31T23:59:59.999Z`) : null;

    const yearFilter = year
      ? {
        created_at: {
          gte: startOfYear,
          lte: endOfYear,
        },
      }
      : {};

    const ownerFilter = owner ? { owner_id: owner } : {};

    const combinedFilter = { ...yearFilter, ...ownerFilter };

    const assetCount = await prisma.asset.count({
      where: combinedFilter,
    });

    const docsCount = await prisma.documents.count({
      where: combinedFilter,
    });

    const computerStats = await prisma.computers.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const licenseStats = await prisma.licenses.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const domainStats = await prisma.domains.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        price: true,
      },
    });

    const atsStats = await prisma.aTS.aggregate({
      where: combinedFilter,
      _count: true,
      _sum: {
        value: true,
      },
    });

    const computersCount = computerStats._count;
    const totalPriceComputer = computerStats._sum.price || 0;

    const licensesCount = licenseStats._count;
    const totalPriceLicense = licenseStats._sum.price || 0;

    const domainsCount = domainStats._count;
    const totalPriceDomain = domainStats._sum.price || 0;

    const atsCount = atsStats._count;
    const totalPriceAts = atsStats._sum.value || 0;

    const licenseWillExpire = await prisma.licenses.count({
      where: {
        ...combinedFilter,
        expiration: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const computerWillExpire = await prisma.computers.count({
      where: {
        ...combinedFilter,
        expiration: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const domainWillExpire = await prisma.domains.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const atsWillExpire = await prisma.aTS.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30)),
        },
      },
    });

    const licenseExpired = await prisma.licenses.count({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
    });

    const computerExpired = await prisma.computers.count({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
    });

    const domainExpired = await prisma.domains.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
    });

    const atsExpired = await prisma.aTS.count({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
    });

    const totalPriceAsset =
      totalPriceLicense + totalPriceComputer + totalPriceDomain + totalPriceAts;

    const expiredComputers = await prisma.computers.findMany({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        serial_number: true,
        expiration: true,
        price: true,
      },
    });

    const expiredLicenses = await prisma.licenses.findMany({
      where: {
        ...combinedFilter,
        expiration: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        serial_number: true,
        expiration: true,
        price: true,
      },
    });

    const expiredAts = await prisma.aTS.findMany({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        name: true,
        expiration_date: true,
        value: true,
      },
    });

    const expiredDomains = await prisma.domains.findMany({
      where: {
        ...combinedFilter,
        expiration_date: {
          lte: new Date(),
        },
      },
      select: {
        id: true,
        domain_name: true,
        expiration_date: true,
        price: true,
      },
    });

    return {
      totalAset: assetCount,
      nilaiTotalAset: totalPriceAsset,
      detailAset: {
        dokumen: docsCount,
        komputer: computersCount,
        domain: domainsCount,
        lisensi: licensesCount,
        ats: atsCount,
      },
      asetKadaluarsa: {
        dokumen: domainExpired,
        komputer: computerExpired,
        domain: domainExpired,
        lisensi: licenseExpired,
        ats: atsExpired,
      },
      asetKadaluarsa30: {
        komputer: computerWillExpire,
        domain: domainWillExpire,
        lisensi: licenseWillExpire,
        ats: atsWillExpire,
      },
      detailAsetKadaluarsa: {
        komputer: expiredComputers,
        domain: expiredDomains,
        lisensi: expiredLicenses,
        ats: expiredAts,
      }
    }
  }
}
