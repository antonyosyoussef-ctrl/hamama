/**
 * MerchantSubscriptionController — Story 8.2: Subscription Tier Display & Feature Comparison
 *
 * Routes (all under global prefix /api/v1):
 *   GET  /api/v1/merchant/subscription             — current tier + comparison table (MerchantGuard)
 *   POST /api/v1/merchant/subscription/upgrade     — initiate premium upgrade via Paymob (MerchantGuard)
 *   POST /api/v1/merchant/subscription/webhook     — Paymob payment callback (IP + HMAC protected)
 *   PATCH /api/v1/admin/merchants/:id/subscription-tier — admin manual tier update (AdminGuard)
 */
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import { AdminGuard } from '../../common/guards/admin.guard'
import { PaymobIpGuard } from '../payments/guards/paymob-ip.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { MerchantSubscriptionService } from './merchant-subscription.service'
import { UpdateSubscriptionTierDto } from './dto/update-subscription-tier.dto'
import type {
  MerchantSubscriptionResponse,
  SubscriptionUpgradeInitResponse,
} from '@hamama/shared-types'

// ─── Merchant routes ──────────────────────────────────────────────────────────

@Controller('merchant/subscription')
export class MerchantSubscriptionController {
  constructor(
    private readonly subscriptionService: MerchantSubscriptionService,
  ) {}

  /**
   * GET /api/v1/merchant/subscription
   *
   * AC1: Returns current tier highlighted with renewal/trial remaining date.
   * AC2: Returns tier comparison table (productLimit, commissionRate, priority).
   * AC3: Returns canUpgrade flag so UI shows the upgrade CTA.
   * AC5: Reflects admin manual tier changes on each refresh.
   * AC6: Does not touch order data — no risk of blocking order handling.
   */
  @Get()
  @UseGuards(MerchantGuard)
  @HttpCode(HttpStatus.OK)
  async getSubscription(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: MerchantSubscriptionResponse }> {
    const data = await this.subscriptionService.getMerchantSubscription(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/merchant/subscription/upgrade
   *
   * AC4: Initiates the Paymob payment flow for the premium tier.
   * Returns the paymentToken for use with the Paymob SDK/iframe.
   * Only eligible merchants (trial or basic) may initiate an upgrade.
   */
  @Post('upgrade')
  @UseGuards(MerchantGuard)
  @HttpCode(HttpStatus.OK)
  async initiateUpgrade(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: SubscriptionUpgradeInitResponse }> {
    const data = await this.subscriptionService.initiateUpgrade(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/merchant/subscription/webhook
   *
   * Paymob payment callback for subscription payments.
   *
   * SECURITY:
   * - PaymobIpGuard: rejects non-whitelisted IPs
   * - HMAC validation inside service
   * - No Firebase auth — Paymob calls this directly
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PaymobIpGuard)
  async handleWebhook(
    @Body() body: Record<string, unknown>,
    @Query('hmac') hmac: string | undefined,
  ): Promise<{ ok: boolean }> {
    await this.subscriptionService.handleUpgradeWebhook(body, hmac ?? '')
    return { ok: true }
  }
}

// ─── Admin route ──────────────────────────────────────────────────────────────

@Controller('admin/merchants')
@UseGuards(AdminGuard)
export class AdminMerchantSubscriptionController {
  constructor(
    private readonly subscriptionService: MerchantSubscriptionService,
  ) {}

  /**
   * PATCH /api/v1/admin/merchants/:id/subscription-tier
   *
   * AC5: Allows an admin to manually upgrade or downgrade a merchant's tier.
   * Change is written to the audit log with the admin's user ID.
   */
  @Patch(':id/subscription-tier')
  @HttpCode(HttpStatus.OK)
  async updateTier(
    @Param('id', new ParseUUIDPipe()) merchantId: string,
    @Body() dto: UpdateSubscriptionTierDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { ok: boolean } }> {
    await this.subscriptionService.adminUpdateTier(merchantId, dto.tier, req.user.uid)
    return { data: { ok: true } }
  }
}
