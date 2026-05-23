/**
 * MerchantController — Story 2.4: Merchant Activation via Admin Approval
 *
 * Routes (all under global prefix /api/v1):
 *   GET  /api/v1/admin/merchants/pending         — list all pending merchant applications (AdminGuard)
 *   PATCH /api/v1/admin/merchants/:id/approve    — approve merchant (AdminGuard)
 *   PATCH /api/v1/admin/merchants/:id/reject     — reject merchant with reason (AdminGuard)
 *
 * All endpoints protected by AdminGuard — requires Firebase ID token with role=admin.
 */
import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common'
import { MerchantService, type PendingMerchant } from './merchant.service'
import { ApproveMerchantDto } from './dto/approve-merchant.dto'
import { RejectMerchantDto } from './dto/reject-merchant.dto'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { Req } from '@nestjs/common'
import type { UpdateDeliveryFeeRequest } from '@hamama/shared-types'

@Controller('admin/merchants')
@UseGuards(AdminGuard)
export class MerchantController {
  constructor(private readonly merchantService: MerchantService) {}

  /**
   * GET /api/v1/admin/merchants/pending
   *
   * Returns all merchant accounts with is_active = false, ordered oldest-first.
   * AC1: Pending applications appear in Admin Dashboard approval queue.
   */
  @Get('pending')
  async getPendingMerchants(): Promise<{ data: PendingMerchant[] }> {
    const merchants = await this.merchantService.getPendingMerchants()
    return { data: merchants }
  }

  /**
   * PATCH /api/v1/admin/merchants/:id/approve
   *
   * Approves a pending merchant — sets is_active = true.
   * AC2: Sends FCM push notification to merchant on approval.
   */
  @Patch(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approveMerchant(
    @Param('id', new ParseUUIDPipe()) merchantId: string,
    @Body() dto: ApproveMerchantDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { ok: boolean } }> {
    await this.merchantService.approveMerchant(merchantId, req.user.uid, dto)
    return { data: { ok: true } }
  }

  /**
   * PATCH /api/v1/admin/merchants/:id/reject
   *
   * Rejects a pending merchant application with a required reason.
   * AC3: Writes immutable audit log + sends FCM notification with reason.
   */
  @Patch(':id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectMerchant(
    @Param('id', new ParseUUIDPipe()) merchantId: string,
    @Body() dto: RejectMerchantDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { ok: boolean } }> {
    await this.merchantService.rejectMerchant(merchantId, req.user.uid, dto)
    return { data: { ok: true } }
  }

  /**
   * PATCH /api/v1/admin/merchants/:id/delivery-fee — Story 15-1
   *
   * Set per-merchant delivery fee: flat EGP or percentage of order subtotal.
   */
  @Patch(':id/delivery-fee')
  @HttpCode(HttpStatus.OK)
  async updateDeliveryFee(
    @Param('id', new ParseUUIDPipe()) merchantId: string,
    @Body() dto: UpdateDeliveryFeeRequest,
  ) {
    const result = await this.merchantService.updateDeliveryFee(merchantId, dto)
    return { data: result }
  }
}
