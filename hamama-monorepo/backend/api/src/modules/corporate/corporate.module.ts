import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { CorporateController } from './corporate.controller'
import { CorporateService } from './corporate.service'
import { CorporateRepository } from './corporate.repository'

@Module({
  imports: [PrismaModule],
  controllers: [CorporateController],
  providers: [CorporateService, CorporateRepository],
  exports: [CorporateService],
})
export class CorporateModule {}
