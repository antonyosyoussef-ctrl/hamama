import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { SmsModule } from '../sms/sms.module'
import { PrismaModule } from '../../prisma/prisma.module'
import { ReferralModule } from '../referral/referral.module'

@Module({
  imports: [
    SmsModule,
    PrismaModule,
    ReferralModule,
    // Register data-deletion queue for dispatching from AuthService (Story 2.6 AC2)
    BullModule.registerQueue({ name: 'data-deletion' }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
