/**
 * LoyaltyController — Story 11.4: حمامة بوينتس
 *
 * GET  /api/v1/loyalty/balance   — get current points balance
 * GET  /api/v1/loyalty/history   — paginated transaction history
 */
import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common'
import { LoyaltyService } from './loyalty.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  /**
   * GET /api/v1/loyalty/balance
   * Returns the current loyalty points balance for the authenticated customer.
   */
  @Get('balance')
  @UseGuards(CustomerGuard)
  async getBalance(@Req() req: AuthenticatedRequest) {
    const data = await this.loyaltyService.getBalance(req.user.uid)
    return { data }
  }

  /**
   * GET /api/v1/loyalty/history?page=1&pageSize=20
   * Returns paginated loyalty transaction history (newest first).
   */
  @Get('history')
  @UseGuards(CustomerGuard)
  async getHistory(
    @Req() req: AuthenticatedRequest,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(20), ParseIntPipe) pageSize: number,
  ) {
    const data = await this.loyaltyService.getHistory(req.user.uid, page, Math.min(pageSize, 50))
    return { data }
  }
}
