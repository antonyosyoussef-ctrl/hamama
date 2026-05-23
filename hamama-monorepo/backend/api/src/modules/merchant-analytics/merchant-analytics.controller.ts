/**
 * MerchantAnalyticsController — Story 13-2: Merchant Analytics Dashboard
 *
 * Routes (all under global prefix /api/v1):
 *   GET /api/v1/merchant/analytics?days=7|30|90   — analytics summary (MerchantGuard)
 */
import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { MerchantAnalyticsService } from './merchant-analytics.service'
import type { AnalyticsPeriodDays } from '@hamama/shared-types'

const VALID_DAYS: AnalyticsPeriodDays[] = [7, 30, 90]

@Controller('merchant/analytics')
@UseGuards(MerchantGuard)
export class MerchantAnalyticsController {
  constructor(private readonly service: MerchantAnalyticsService) {}

  /**
   * GET /api/v1/merchant/analytics?days=7|30|90
   * Returns aggregated analytics for the authenticated merchant.
   */
  @Get()
  async getAnalytics(
    @Query('days') daysParam: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const days = parseInt(daysParam ?? '30', 10) as AnalyticsPeriodDays
    if (!VALID_DAYS.includes(days)) {
      throw new BadRequestException({
        message: 'days must be 7, 30, or 90',
        code: 'INVALID_PERIOD',
      })
    }
    const data = await this.service.getAnalytics(req.user.uid, days)
    return { data }
  }
}
