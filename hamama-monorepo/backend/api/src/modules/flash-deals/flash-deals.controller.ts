/**
 * FlashDealsController — Story 11.5: عروض فلاش
 *
 * Merchant endpoints:
 *   POST   /api/v1/merchant/flash-deals         — create deal
 *   GET    /api/v1/merchant/flash-deals         — list own deals
 *   DELETE /api/v1/merchant/flash-deals/:id     — cancel deal early
 *
 * Customer endpoint:
 *   GET    /api/v1/flash-deals/active           — active deals in neighborhood
 */
import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common'
import { FlashDealsService } from './flash-deals.service'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type { CreateFlashDealRequest } from '@hamama/shared-types'

// ─── Merchant controller ──────────────────────────────────────────────────────

@Controller('merchant/flash-deals')
export class MerchantFlashDealsController {
  constructor(private readonly flashDealsService: FlashDealsService) {}

  /**
   * POST /api/v1/merchant/flash-deals
   * Create a new flash deal. Max 3 active per merchant.
   */
  @Post()
  @UseGuards(MerchantGuard)
  async createDeal(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateFlashDealRequest,
  ) {
    const deal = await this.flashDealsService.createDeal(req.user.uid, dto)
    return { data: deal }
  }

  /**
   * GET /api/v1/merchant/flash-deals
   * List all deals for the authenticated merchant (all statuses, newest first).
   */
  @Get()
  @UseGuards(MerchantGuard)
  async listDeals(@Req() req: AuthenticatedRequest) {
    const deals = await this.flashDealsService.getMerchantDeals(req.user.uid)
    return { data: { deals } }
  }

  /**
   * DELETE /api/v1/merchant/flash-deals/:id
   * Cancel an active deal early (own deals only).
   */
  @Delete(':id')
  @UseGuards(MerchantGuard)
  async cancelDeal(
    @Req() req: AuthenticatedRequest,
    @Param('id') dealId: string,
  ) {
    const deal = await this.flashDealsService.cancelDeal(req.user.uid, dealId)
    return { data: deal }
  }
}

// ─── Customer controller ──────────────────────────────────────────────────────

@Controller('flash-deals')
export class CustomerFlashDealsController {
  constructor(private readonly flashDealsService: FlashDealsService) {}

  /**
   * GET /api/v1/flash-deals/active?neighborhoodId=...
   * Returns currently active flash deals in the customer's neighborhood.
   * neighborhoodId is passed as a query param (from the customer's stored location).
   */
  @Get('active')
  @UseGuards(CustomerGuard)
  async getActiveDeals(
    @Req() _req: AuthenticatedRequest,
    @Query('neighborhoodId') neighborhoodId: string,
  ) {
    if (!neighborhoodId) {
      return { data: { deals: [] } }
    }
    const deals = await this.flashDealsService.getActiveDealsForNeighborhood(neighborhoodId)
    return { data: { deals } }
  }
}
