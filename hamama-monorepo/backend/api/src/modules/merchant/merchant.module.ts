import { Module } from '@nestjs/common'
import { MerchantService } from './merchant.service'
import { MerchantController } from './merchant.controller'
import { PrismaModule } from '../../prisma/prisma.module'
import { SmsModule } from '../sms/sms.module'

/**
 * MerchantModule — Story 9.2 (extends Story 2.4)
 * Provides admin-facing merchant approval/rejection endpoints.
 * FcmModule is @Global() — no need to import here explicitly.
 * SmsModule is imported to send SMS notifications on approve/reject.
 */
@Module({
  imports: [PrismaModule, SmsModule],
  providers: [MerchantService],
  controllers: [MerchantController],
  exports: [MerchantService],
})
export class MerchantModule {}
