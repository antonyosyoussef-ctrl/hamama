import { Module } from '@nestjs/common'
import { SavedCardsService } from './saved-cards.service'
import { CardPaymentController, SavedCardsController } from './saved-cards.controller'
import { PrismaModule } from '../../prisma/prisma.module'
import { PaymentsModule } from '../payments/payments.module'

@Module({
  imports: [PrismaModule, PaymentsModule],
  controllers: [CardPaymentController, SavedCardsController],
  providers: [SavedCardsService],
  exports: [SavedCardsService],
})
export class SavedCardsModule {}
