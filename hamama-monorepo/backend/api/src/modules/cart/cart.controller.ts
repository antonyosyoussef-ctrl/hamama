/**
 * CartController — Story 3.6 AC6
 *
 * POST /api/v1/cart/validate — pre-checkout availability check.
 * Protected by CustomerGuard.
 */
import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { CartService } from './cart.service'
import { ValidateCartDto } from './dto/validate-cart.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'

@Controller('cart')
@UseGuards(CustomerGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  /**
   * POST /api/v1/cart/validate
   *
   * Validates that all cart items are still available before checkout.
   * Returns unavailable items so the client can highlight them.
   */
  @Post('validate')
  async validate(@Body() dto: ValidateCartDto) {
    const result = await this.cartService.validateCart(dto)
    return { data: result }
  }
}
