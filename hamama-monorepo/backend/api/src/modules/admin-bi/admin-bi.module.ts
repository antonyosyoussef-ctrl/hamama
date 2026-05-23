import { Module } from '@nestjs/common'
import { AdminBiService } from './admin-bi.service'
import { AdminBiController } from './admin-bi.controller'
import { PrismaModule } from '../../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [AdminBiController],
  providers: [AdminBiService],
})
export class AdminBiModule {}
