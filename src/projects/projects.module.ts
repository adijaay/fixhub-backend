import { Module } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { LogService, UploadService } from 'src/utils';
import { DetailsModule } from './details/details.module';
import { ProductsModule } from './products/products.module';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from './users/projectusers.module';
// import { BulkModule } from './bulk/bulk.module';
import { TerminModule } from './termin/termin.module';
import { WeightsModule } from './weights/weights.module';
import { WeightService } from './weights/weights.service';

@Module({
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    UsersService,
    LogService,
    UploadService,
    WeightService
  ],
  imports: [UsersModule, RolesModule, ProductsModule, DetailsModule, TerminModule, WeightsModule, 
    // BulkModule
    ],
})
export class ProjectsModule {}
