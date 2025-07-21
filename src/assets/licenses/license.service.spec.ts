import { NotFoundException } from '@nestjs/common';
import { LicensesService } from './licenses.service';

// Language: TypeScript

describe('LicensesService', () => {
  let licensesService: LicensesService;
  let prisma: any;
  let logService: any;

  beforeEach(() => {
    // Create basic mocks for nested prisma methods.
    prisma = {
      licenses: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      asset: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        findMany: jest.fn(),
      },
      mappingAssetsItems: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      mD_Owner: {
        findUnique: jest.fn(),
      },
      mD_Type: {
        findUnique: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    logService = {
      createLog: jest.fn(),
      updateLog: jest.fn(),
      deleteLog: jest.fn(),
    };

    // For $transaction, simply call the callback with a mocked transaction object.
    prisma.$transaction.mockImplementation(
      async (callback: (tx: any) => any) => {
        const tx = {
          licenses: prisma.licenses,
          asset: prisma.asset,
          mappingAssetsItems: prisma.mappingAssetsItems,
          mD_Owner: prisma.mD_Owner,
          mD_Type: prisma.mD_Type,
          logs: { create: jest.fn() },
        };
        return await callback(tx);
      },
    );

    licensesService = new LicensesService(prisma, logService);
  });

  describe('findAll', () => {
    it('should return paginated licenses', async () => {
      const data = { page: 2, per_page: 5, search: 'Test' };
      prisma.licenses.count.mockResolvedValue(12);
      prisma.licenses.findMany.mockResolvedValue([
        { id: 1, name: 'License Test' },
      ]);

      const result = await licensesService.findAll(data);
      expect(prisma.licenses.count).toHaveBeenCalledWith({
        where: expect.any(Object),
      });
      expect(prisma.licenses.findMany).toHaveBeenCalledWith({
        where: expect.any(Object),
        skip: 5,
        take: 5,
        orderBy: { created_at: 'desc' },
      });
      expect(result).toEqual({
        total_items: 12,
        total_pages: Math.ceil(12 / 5),
        current_page: 2,
        per_page: 5,
        data: [{ id: 1, name: 'License Test' }],
      });
    });
  });

  describe('exportData', () => {
    it('should return exported licenses data', async () => {
      const data = {
        per_page: 3,
        sortBy: 'name',
        order: 'asc',
        search: 'Export',
      };
      prisma.licenses.count.mockResolvedValue(3);
      prisma.licenses.findMany.mockResolvedValue([
        {
          id: 1,
          name: 'License Export',
          status: { name: 'Active' },
          publisher: { name: 'Pub' },
          type: { name: 'Type1' },
        },
      ]);

      const result = await licensesService.exportData(data);
      expect(prisma.licenses.count).toHaveBeenCalledWith({
        where: expect.any(Object),
      });
      expect(prisma.licenses.findMany).toHaveBeenCalledWith({
        where: expect.any(Object),
        skip: 0,
        take: 3,
        orderBy: { name: 'asc' },
        include: { status: true, publisher: true, type: true },
      });
      expect(result).toEqual({
        total_items: 3,
        total_pages: 1,
        current_page: 1,
        per_page: 3,
        data: [
          {
            id: 1,
            name: 'License Export',
            status: { name: 'Active' },
            publisher: { name: 'Pub' },
            type: { name: 'Type1' },
            status_name: 'Active',
            publisher_name: 'Pub',
            type_name: 'Type1',
          },
        ],
      });
    });
  });

  describe('findOne', () => {
    it('should return a license with mapped items', async () => {
      // Dummy license with asset having Items with items_child having arrays.
      const dummyLicense = {
        id: 1,
        name: 'Test License',
        asset: {
          id: 10,
          Items: [
            {
              items_child: {
                Computers: [{ id: 100, asset: { id: 200 } }],
                Licenses: [{ id: 101, asset: { id: 201 } }],
                Documents: [],
              },
            },
            {
              items_child: {
                Computers: [],
                Licenses: [],
                Documents: [{ id: 102, asset: { id: 202 } }],
              },
            },
          ],
        },
      };
      prisma.licenses.findUnique.mockResolvedValue(dummyLicense);

      const result = await licensesService.findOne(1);
      expect(prisma.licenses.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: expect.any(Object),
      });
      expect(result).toHaveProperty('id', 1);
      // Expected items array: first license mapped from Computers, Licenses, and second mapped from Documents
      expect(result.items).toEqual([
        dummyLicense.asset.Items[0].items_child.Computers[0],
        dummyLicense.asset.Items[0].items_child.Licenses[0],
        dummyLicense.asset.Items[1].items_child.Documents[0],
      ]);
      // asset property should be deleted from result
      expect(result).not.toHaveProperty('asset');
    });

    it('should throw NotFoundException when license not found', async () => {
      prisma.licenses.findUnique.mockResolvedValue(null);
      await expect(licensesService.findOne(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a license and return the full result', async () => {
      const inputData = {
        name: 'New License',
        expiration: new Date().toISOString(),
        description: 'Test Desc',
        serial_number: 'SN123',
        price: 100,
        publisher_id: 1,
        status_id: 1,
        type_id: 1,
        owner_id: 1,
      };
      // Mocks for transaction flow
      prisma.$transaction.mockImplementation(async (cb: any) => {
        const tx = {
          mD_Owner: {
            findUnique: jest.fn().mockResolvedValue({ id: 1, name: 'Owner1' }),
          },
          asset: {
            create: jest.fn().mockResolvedValue({ id: 10 }),
            update: jest
              .fn()
              .mockResolvedValue({ id: 10, name: inputData.name }),
          },
          licenses: {
            create: jest.fn().mockResolvedValue({ id: 1, asset_id: 10 }),
            findUnique: jest.fn().mockResolvedValue({
              id: 1,
              name: inputData.name,
              asset_id: 10,
              asset: { Items: [] },
            }),
          },
          mappingAssetsItems: {
            createMany: jest.fn(),
          },
        };
        return await cb(tx);
      });
      const result = await licensesService.create(inputData);
      expect(result).toHaveProperty('id', 1);
      expect(result).toHaveProperty('name', inputData.name);
    });
  });

  describe('delete', () => {
    it('should delete a license and associated asset', async () => {
      prisma.$transaction.mockImplementation(async (cb: any) => {
        const tx = {
          licenses: {
            delete: jest.fn().mockResolvedValue({ id: 1, asset_id: 10 }),
          },
          asset: {
            delete: jest.fn().mockResolvedValue({ id: 10 }),
          },
          logService: {},
        };
        return await cb(tx);
      });
      const result = await licensesService.delete(1);
      expect(result).toEqual({ id: 1, asset_id: 10 });
    });
  });

  describe('update', () => {
    it('should update a license and related asset', async () => {
      const updateData = {
        name: 'Updated License',
        publisher_id: 1,
        type_id: 1,
        owner_id: 1,
        status_id: 1,
      };
      licensesService.findOne = jest
        .fn()
        .mockResolvedValue({ id: 1, asset_id: 10 });
      prisma.$transaction.mockImplementation(async (cb: any) => {
        const tx = {
          mD_Type: {
            findUnique: jest.fn().mockResolvedValue({ id: 1, name: 'Type1' }),
          },
          mD_Owner: {
            findUnique: jest.fn().mockResolvedValue({ id: 1, name: 'Owner1' }),
          },
          licenses: {
            update: jest.fn().mockResolvedValue({
              id: 1,
              name: updateData.name,
              asset_id: 10,
            }),
          },
          asset: {
            update: jest
              .fn()
              .mockResolvedValue({ id: 10, name: updateData.name }),
          },
          mappingAssetsItems: {
            deleteMany: jest.fn(),
            createMany: jest.fn(),
          },
        };
        return await cb(tx);
      });

      const result = await licensesService.update(1, updateData);
      expect(result).toEqual({ id: 1, name: updateData.name, asset_id: 10 });
    });

    it('should throw NotFoundException when license to update does not exist', async () => {
      licensesService.findOne = jest.fn().mockResolvedValue(null);
      await expect(licensesService.update(999, {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getLicensesExpiringInDays and getExpiringLicenses', () => {
    it('should return licenses expiring in given days', async () => {
      // Set up prisma.licenses.findMany to return dummy licenses
      const dummyLicenses = [{ id: 1, expiration: new Date().toISOString() }];
      prisma.licenses.findMany.mockResolvedValue(dummyLicenses);

      const resultInDays = await licensesService.getLicensesExpiringInDays(7);
      expect(prisma.licenses.findMany).toHaveBeenCalledWith({
        where: {
          expiration: {
            gte: expect.any(Date),
            lte: expect.any(Date),
          },
        },
      });
      expect(resultInDays).toEqual(dummyLicenses);
    });

    it('should return expiring licenses segregated by days', async () => {
      // For each call getLicensesExpiringInDays, return a different array.
      const licenses7 = [{ id: 7 }];
      const licenses14 = [{ id: 14 }];
      const licenses30 = [{ id: 30 }];
      prisma.licenses.findMany
        .mockResolvedValueOnce(licenses7)
        .mockResolvedValueOnce(licenses14)
        .mockResolvedValueOnce(licenses30);

      const result = await licensesService.getExpiringLicenses();
      expect(result).toEqual({
        in7Days: licenses7,
        in14Days: licenses14,
        in30Days: licenses30,
      });
    });
  });
});
