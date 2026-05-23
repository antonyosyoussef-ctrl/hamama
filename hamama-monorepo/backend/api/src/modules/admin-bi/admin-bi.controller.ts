/**
 * AdminBiController — Story 13-5: Admin BI Reports + Story 15-3: Delivery Fee Reports
 *                      Story 15-4: OTP delivery stats
 *
 * GET /api/v1/admin/bi/city-kpi?cityId=&days=
 * GET /api/v1/admin/bi/retention?cityId=
 * GET /api/v1/admin/bi/driver-payouts?cityId=&days=
 * GET /api/v1/admin/bi/neighborhood-funnel?neighborhoodId=
 * GET /api/v1/admin/bi/driver-payouts/csv?cityId=&days= — CSV export
 * GET /api/v1/admin/bi/delivery-fees — per-merchant delivery fee summary
 * GET /api/v1/admin/bi/delivery-fees/:merchantId — settlements for one merchant
 * POST /api/v1/admin/bi/delivery-fees/:merchantId/settle — mark as settled
 * GET /api/v1/admin/bi/otp-stats?days= — Story 15-4: OTP delivery stats
 */
import { Controller, Get, Post, Query, Req, UseGuards, Res, Param, Body } from '@nestjs/common'
import type { Response } from 'express'
import { AdminBiService } from './admin-bi.service'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

@Controller('admin/bi')
@UseGuards(AdminGuard)
export class AdminBiController {
  constructor(private readonly adminBiService: AdminBiService) {}

  @Get('city-kpi')
  async getCityKpi(
    @Query('cityId') cityId: string,
    @Query('days') daysStr = '30',
  ) {
    const days = Math.min(90, Math.max(1, parseInt(daysStr, 10) || 30))
    const kpi = await this.adminBiService.getCityKpi(cityId, days)
    return { data: { kpi } }
  }

  @Get('retention')
  async getRetention(@Query('cityId') cityId: string) {
    const cohorts = await this.adminBiService.getRetentionCohorts(cityId)
    return { data: { cohorts } }
  }

  @Get('driver-payouts/csv')
  async getDriverPayoutsCsv(
    @Query('cityId') cityId: string,
    @Query('days') daysStr = '30',
    @Res() res: Response,
  ) {
    const days = Math.min(90, Math.max(1, parseInt(daysStr, 10) || 30))
    const payouts = await this.adminBiService.getDriverPayouts(cityId, days)

    const header = 'Driver ID,Phone,Orders,Earned (EGP),Bonus (EGP),Period Start,Period End\n'
    const rows = payouts
      .map(
        (p) =>
          `${p.driverId},${p.driverName},${p.totalOrders},${p.totalEarnedEgp.toFixed(2)},${p.bonusEgp.toFixed(2)},${p.periodStart},${p.periodEnd}`,
      )
      .join('\n')

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="driver-payouts-${days}d.csv"`)
    res.send(header + rows)
  }

  @Get('driver-payouts')
  async getDriverPayouts(
    @Query('cityId') cityId: string,
    @Query('days') daysStr = '30',
  ) {
    const days = Math.min(90, Math.max(1, parseInt(daysStr, 10) || 30))
    const payouts = await this.adminBiService.getDriverPayouts(cityId, days)
    return { data: { payouts } }
  }

  @Get('neighborhood-funnel')
  async getNeighborhoodFunnel(@Query('neighborhoodId') neighborhoodId: string) {
    const funnel = await this.adminBiService.getNeighborhoodFunnel(neighborhoodId)
    return { data: { funnel } }
  }

  // ── Merchant BI — Story 15-1 ─────────────────────────────────────────────

  @Get('merchants')
  async getMerchantsSummary() {
    const merchants = await this.adminBiService.getMerchantsSummary()
    return { data: { merchants } }
  }

  @Get('merchants/:merchantId')
  async getMerchantDetail(@Param('merchantId') merchantId: string) {
    const merchant = await this.adminBiService.getMerchantDetail(merchantId)
    return { data: { merchant } }
  }

  // ── Delivery Fee Reports — Story 15-3 ─────────────────────────────────────

  /** GET /admin/bi/delivery-fees — per-merchant summary with pending/settled totals */
  @Get('delivery-fees')
  async getDeliveryFeeSummary() {
    const summary = await this.adminBiService.getDeliveryFeeSummary()
    return { data: { summary } }
  }

  /** GET /admin/bi/delivery-fees/:merchantId?settled=true|false — list settlements */
  @Get('delivery-fees/:merchantId')
  async getMerchantSettlements(
    @Param('merchantId') merchantId: string,
    @Query('settled') settledStr?: string,
  ) {
    const settled = settledStr === 'true' ? true : settledStr === 'false' ? false : undefined
    const settlements = await this.adminBiService.getMerchantSettlements(merchantId, settled)
    return { data: { settlements } }
  }

  /** POST /admin/bi/delivery-fees/:merchantId/settle — mark pending settlements as settled */
  @Post('delivery-fees/:merchantId/settle')
  async settleMerchantFees(
    @Param('merchantId') merchantId: string,
    @Query('before') beforeDate: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.adminBiService.settleMerchantDeliveryFees(merchantId, req.user.uid, beforeDate)
    return { data: result }
  }

  // ── OTP Stats — Story 15-4 ────────────────────────────────────────────────

  /** GET /admin/bi/otp-stats?days=7 — per-day OTP provider delivery stats */
  @Get('otp-stats')
  async getOtpStats(@Query('days') daysStr = '7') {
    const days = Math.min(90, Math.max(1, parseInt(daysStr, 10) || 7))
    const stats = await this.adminBiService.getOtpStats(days)
    return { data: stats }
  }
}
