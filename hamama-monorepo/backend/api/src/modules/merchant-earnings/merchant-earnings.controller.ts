/**
 * MerchantEarningsController — Story 8.1: Merchant Earnings Dashboard
 *
 * Routes (all under global prefix /api/v1):
 *   GET /api/v1/merchant/earnings              — earnings summary + paginated order list
 *   GET /api/v1/merchant/earnings/:orderId     — single completed order detail
 *
 * Both endpoints are protected by MerchantGuard.
 */
import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import { type AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { MerchantEarningsService } from './merchant-earnings.service'
import type {
  MerchantEarningsPeriod,
  MerchantEarningsResponse,
  MerchantOrderDetail,
} from '@hamama/shared-types'

const VALID_PERIODS: MerchantEarningsPeriod[] = ['today', 'week', 'month']

@Controller('merchant/earnings')
@UseGuards(MerchantGuard)
export class MerchantEarningsController {
  constructor(private readonly earningsService: MerchantEarningsService) {}

  /**
   * GET /api/v1/merchant/earnings?period=today|week|month&page=1&pageSize=20
   *
   * AC1: Three period tabs — اليوم / الأسبوع / الشهر.
   * AC2: Summary metrics — completedOrders, grossSalesEGP, platformFeeEGP, netEarningsEGP.
   * AC4: Paginated completed order rows (20 per page).
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getEarnings(
    @Query('period') period: string,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: MerchantEarningsResponse }> {
    const safePeriod: MerchantEarningsPeriod = VALID_PERIODS.includes(
      period as MerchantEarningsPeriod,
    )
      ? (period as MerchantEarningsPeriod)
      : 'today'

    const pageNum = parseInt(page, 10) || 1
    const pageSizeNum = parseInt(pageSize, 10) || 20

    const result = await this.earningsService.getEarnings(
      req.user.uid,
      safePeriod,
      pageNum,
      pageSizeNum,
    )
    return { data: result }
  }

  /**
   * GET /api/v1/merchant/earnings/:orderId
   *
   * AC5: Items sold, individual prices, delivery fee split, and net earning.
   * Returns 404 if the order is not found or does not belong to this merchant.
   */
  @Get(':orderId')
  @HttpCode(HttpStatus.OK)
  async getOrderDetail(
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: MerchantOrderDetail }> {
    const result = await this.earningsService.getOrderDetail(req.user.uid, orderId)
    return { data: result }
  }
}
