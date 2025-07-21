import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';
import { ComputersModule } from './computers/computers.module';
import { DocumentsModule } from './documents/documents.module';
import { LicensesModule } from './licenses';
import { DomainModule } from './domain/domain.module';
import { AtsModule } from './ats/ats.module';

@Module({
  controllers: [AssetsController],
  imports: [
    DocumentsModule,
    LicensesModule,
    ComputersModule,
    PrismaModule,
    DomainModule,
    AtsModule,
  ],
  providers: [AssetsService],
})
export class AssetsModule {}
