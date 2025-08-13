import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, PrismaService, LogService],
})

export class SkillsModule { }
