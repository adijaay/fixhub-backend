import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { PrismaService } from 'src/prisma';
import * as request from 'supertest';
import { LicensesController } from './licenses.controller';
import { LicensesService } from './licenses.service';

// Language: TypeScript

// Dummy JwtAuthGuard that always allows and injects a dummy user
class JwtAuthGuardMock implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = { user_id: 1 };
    return true;
  }
}

// Create mock objects for LicensesService and PrismaService
const mockLicensesService = {
  findAll: jest.fn().mockResolvedValue({
    total_items: 1,
    total_pages: 1,
    current_page: 1,
    per_page: 10,
    data: [{ id: 1, name: 'Test License' }],
  }),
  create: jest.fn().mockResolvedValue({ id: 1, name: 'New License' }),
  delete: jest
    .fn()
    .mockResolvedValue({ id: 1, name: 'Deleted License', asset_id: 1 }),
  update: jest.fn().mockResolvedValue({ id: 1, name: 'Updated License' }),
  findOne: jest
    .fn()
    .mockResolvedValue({ id: 1, name: 'Test License', asset_id: 1 }),
  exportData: jest.fn().mockResolvedValue({
    total_items: 1,
    total_pages: 1,
    current_page: 1,
    per_page: 10,
    data: [
      {
        id: 1,
        name: 'Test License',
        expiration: new Date().toISOString(),
        description: 'desc',
        serial_number: '123',
        publisher_name: 'Publisher',
        type_name: 'Type',
        price: 100,
        number: 1,
        owner_name: 'Owner',
        status_name: 'Status',
      },
    ],
  }),
};

const mockPrismaService = {
  mD_Type: {
    findUnique: jest.fn().mockResolvedValue({ id: 1, name: 'Type' }),
  },
  mD_Status: {
    findUnique: jest.fn().mockResolvedValue({ id: 1, name: 'Status' }),
  },
};

describe('LicensesController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LicensesController],
      providers: [
        { provide: LicensesService, useValue: mockLicensesService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(JwtAuthGuardMock)
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /assets/licenses (index) should return licenses list', async () => {
    const response = await request(app.getHttpServer())
      .post('/assets/licenses')
      .send({ search: 'test' })
      .expect(200);

    expect(response.body).toEqual({
      statusCode: 200,
      message: 'Licenses retrieved successfully',
      result: expect.any(Object),
    });
    expect(mockLicensesService.findAll).toHaveBeenCalled();
  });

  it('POST /assets/licenses/store (create) should create a license', async () => {
    const createData = {
      name: 'New License',
      publisher_id: 1,
      status_id: 1,
      type_id: 1,
    };

    const response = await request(app.getHttpServer())
      .post('/assets/licenses/store')
      .send(createData)
      .expect(201);

    expect(response.body).toEqual({
      statusCode: 201,
      message: 'License created successfully',
      data: { id: 1, name: 'New License' },
    });
    expect(mockLicensesService.create).toHaveBeenCalled();
  });

  it('DELETE /assets/licenses should delete a license', async () => {
    const response = await request(app.getHttpServer())
      .delete('/assets/licenses')
      .query({ id: 1 })
      .expect(200);

    expect(response.body).toEqual({
      statusCode: 200,
      message: 'License deleted successfully',
      data: { id: 1, name: 'Deleted License', asset_id: 1 },
    });
    expect(mockLicensesService.delete).toHaveBeenCalledWith(
      1,
      expect.any(Object),
    );
  });

  it('PUT /assets/licenses should update a license', async () => {
    const updateData = { name: 'Updated License' };
    const response = await request(app.getHttpServer())
      .put('/assets/licenses')
      .query({ id: 1 })
      .send(updateData)
      .expect(200);

    expect(response.body).toEqual({
      statusCode: 200,
      message: 'License updated successfully',
      data: { id: 1, name: 'Updated License' },
    });
    expect(mockLicensesService.update).toHaveBeenCalledWith(
      1,
      updateData,
      expect.any(Object),
    );
  });

  it('GET /assets/licenses/show/:id should return a license', async () => {
    const response = await request(app.getHttpServer())
      .get('/assets/licenses/show/1')
      .expect(200);

    expect(response.body).toEqual({
      statusCode: 200,
      message: 'License fetched successfully',
      data: { id: 1, name: 'Test License', asset_id: 1 },
    });
    expect(mockLicensesService.findOne).toHaveBeenCalledWith(1);
  });

  it('GET /assets/licenses/export should trigger export and download file', async () => {
    const response = await request(app.getHttpServer())
      .get('/assets/licenses/export')
      .query({})
      .expect(200);

    // Validate header content-disposition exists
    expect(response.header['content-disposition']).toMatch(
      /attachment; filename="licenses-/,
    );
    // Since it is a stream, testing file content is not trivial.
  });
});
