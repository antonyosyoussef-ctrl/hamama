/**
 * AdminOrdersController — Story 9.1: Real-Time Order Monitoring Dashboard + Story 15-1
 *
 * GET  /api/v1/admin/orders/active                  — All active orders table data
 * GET  /api/v1/admin/orders/payment-failed           — Story 15-1: orders stuck in payment_failed
 * GET  /api/v1/admin/orders/:id/timeline             — Full status-change timeline for one order
 * POST /api/v1/admin/orders/:id/intervene            — Manual step completion with audit log
 * POST /api/v1/admin/orders/:id/refund-to-wallet     — Story 12.6: Admin wallet refund after capture
 *
 * All endpoints protected by AdminGuard (role='admin' Firebase claim).
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { AdminOrdersService } from './admin-orders.service'
import { ManualInterventionDto } from './dto/manual-intervention.dto'
import { WalletService } from '../wallet/wallet.service'
import { IsNumber, IsPositive, IsString, IsNotEmpty, Max } from 'class-validator'
import type {
  AdminOrderMonitoringRow,
  AdminOrderTimeline,
  ManualOrderInterventionResponse,
} from '@hamama/shared-types'

class AdminWalletRefundDto {
  @IsNumber()
  @IsPositive()
  @Max(10000)
  amountEgp!: number

  @IsString()
  @IsNotEmpty()
  reasonAr!: string
}

@Controller('admin/orders')
@UseGuards(AdminGuard)
export class AdminOrdersController {
  constructor(
    private readonly service: AdminOrdersService,
    private readonly walletService: WalletService,
  ) {}

  /**
   * GET /api/v1/admin/orders/active?cityId=&neighborhoodId=
   * AC1, AC2, AC3 — returns all pending/accepted/picked_up orders.
   * Story 12.8: optional cityId / neighborhoodId for scoped monitoring.
   */
  @Get('active')
  async getActiveOrders(
    @Query('cityId') cityId?: string,
    @Query('neighborhoodId') neighborhoodId?: string,
  ): Promise<{ data: AdminOrderMonitoringRow[] }> {
    const data = await this.service.getActiveOrders(cityId, neighborhoodId)
    return { data }
  }

  /**
   * GET /api/v1/admin/orders/payment-failed?cityId=&neighborhoodId=
   * Story 15-1 — returns orders in payment_failed status for admin triage.
   * Ordered by createdAt desc (most recent failures first).
   */
  @Get('payment-failed')
  async getPaymentFailedOrders(
    @Query('cityId') cityId?: string,
    @Query('neighborhoodId') neighborhoodId?: string,
  ): Promise<{ data: AdminOrderMonitoringRow[] }> {
    const data = await this.service.getPaymentFailedOrders(cityId, neighborhoodId)
    return { data }
  }

  /**
   * GET /api/v1/admin/orders/:id/timeline
   * AC4 — returns full status-change timeline for one order.
   */
  @Get(':id/timeline')
  async getOrderTimeline(
    @Param('id', ParseUUIDPipe) orderId: string,
  ): Promise<AdminOrderTimeline> {
    return this.service.getOrderTimeline(orderId)
  }

  /**
   * POST /api/v1/admin/orders/:id/intervene
   * AC5 — marks a step complete; writes immutable audit log.
   */
  @Post(':id/intervene')
  async manualIntervene(
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() dto: ManualInterventionDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ManualOrderInterventionResponse> {
    return this.service.manualIntervene(orderId, req.user.uid, dto)
  }

  /**
   * POST /api/v1/admin/orders/:id/refund-to-wallet
   * Story 12.6 Task 6 — admin-initiated wallet refund after order capture.
   * Inserts immutable order_refund ledger entry, increments customer availableEgp.
   * Idempotent on orderId.
   */
  @Post(':id/refund-to-wallet')
  @HttpCode(HttpStatus.OK)
  async refundToWallet(
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() dto: AdminWalletRefundDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { ok: boolean; orderId: string; amountEgp: number; adminUid: string } }> {
    await this.walletService.refund(orderId, dto.amountEgp, dto.reasonAr)
    return {
      data: {
        ok: true,
        orderId,
        amountEgp: dto.amountEgp,
        adminUid: req.user.uid,
      },
    }
  }
}
