import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, LogService],
})

export class SkillsModule { }
