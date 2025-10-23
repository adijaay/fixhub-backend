import { Module } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { LogService, UploadService } from 'src/utils';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { UsersModule } from './users/projectusers.module';
import { RolesModule } from './roles/roles.module';
import { ProductsModule } from './products/products.module';
import { DetailsModule } from './details/details.module';
// import { BulkModule } from './bulk/bulk.module';
import { TerminModule } from './termin/termin.module';

@Module({
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    UsersService,
    LogService,
    UploadService,
  ],
  imports: [UsersModule, RolesModule, ProductsModule, DetailsModule, TerminModule, 
    // BulkModule
    ],
})
export class ProjectsModule {}
