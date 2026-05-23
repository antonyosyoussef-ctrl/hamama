/**
 * CartModule — Story 3.6 AC6
 *
 * Provides POST /api/v1/cart/validate for pre-checkout availability check.
 */
import { Module } from '@nestjs/common'
import { CartController } from './cart.controller'
import { CartService } from './cart.service'
import { PrismaModule } from '../../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [CartController],
  providers: [CartService],
})
export class CartModule {}
