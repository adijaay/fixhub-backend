import { Module } from '@nestjs/common';
import { MasterdatasService } from './masterdatas.service';
import { MasterdatasController } from './masterdatas.controller';
import { ItemTypesModule } from './item-types/item-types.module';
import { CategoriesModule } from './categories/categories.module';
import { ModelsModule } from './models/models.module';
import { StatusItemsModule } from './status-items/status-items.module';
import { ManufacturerModule } from './manufacturer/manufacturer.module';
import { LocationModule } from './location/location.module';
import { RolesModule } from './roles/roles.module';
import { OwnerModule } from './owner/owner.module';
import { TimeZoneModule } from './time-zone/time-zone.module';
import { PositionModule } from './position/position.module';
import { SkillsModule } from './skills/skills.module';
import { ProductsModule } from './products/products.module';
import { ClientsModule } from './clients/clients.module';

@Module({
  controllers: [MasterdatasController],
  providers: [MasterdatasService],
  imports: [
    ItemTypesModule,
    CategoriesModule,
    ModelsModule,
    StatusItemsModule,
    ManufacturerModule,
    LocationModule,
    RolesModule,
    OwnerModule,
    TimeZoneModule,
    PositionModule,
    SkillsModule,
    ProductsModule,
    ClientsModule,
  ],
})
export class MasterdatasModule {}
