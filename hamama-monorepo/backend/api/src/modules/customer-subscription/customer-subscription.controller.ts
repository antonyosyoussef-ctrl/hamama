/**
 * CustomerSubscriptionController — Story 11.1: Hamama Plus Customer Subscription
 *
 * Routes (all under global prefix /api/v1):
 *   GET   /api/v1/customer/subscription          — current status + plan (CustomerGuard)
 *   POST  /api/v1/customer/subscription/checkout — initiate Paymob payment (CustomerGuard)
 *   POST  /api/v1/customer/subscription/webhook  — Paymob callback (IP + HMAC)
 *   PATCH /api/v1/customer/subscription/cancel   — cancel auto-renewal (CustomerGuard)
 */
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { PaymobIpGuard } from '../payments/guards/paymob-ip.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { CustomerSubscriptionService } from './customer-subscription.service'
import type {
  CustomerSubscriptionResponse,
  CustomerSubscriptionCheckoutResponse,
} from '@hamama/shared-types'

@Controller('customer/subscription')
export class CustomerSubscriptionController {
  constructor(
    private readonly subscriptionService: CustomerSubscriptionService,
  ) {}

  /**
   * GET /api/v1/customer/subscription
   *
   * AC1: Returns plan details (free delivery + 10% discount + 99 EGP/month).
   * AC2: Returns active badge info with renewal date.
   * AC6: Returns expired state so UI can show "انتهى اشتراكك — جدد الآن".
   */
  @Get()
  @UseGuards(CustomerGuard)
  @HttpCode(HttpStatus.OK)
  async getSubscription(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: CustomerSubscriptionResponse }> {
    const data = await this.subscriptionService.getSubscription(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/customer/subscription/checkout
   *
   * AC5: Initiates Paymob payment for 99 EGP; returns payment token for SDK.
   */
  @Post('checkout')
  @UseGuards(CustomerGuard)
  @HttpCode(HttpStatus.OK)
  async initiateCheckout(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: CustomerSubscriptionCheckoutResponse }> {
    const data = await this.subscriptionService.initiateCheckout(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/customer/subscription/webhook
   *
   * AC5: Paymob callback — activates subscription immediately on payment success.
   * SECURITY: IP whitelist (PaymobIpGuard) + HMAC validation inside service.
   */
  @Post('webhook')
  @UseGuards(PaymobIpGuard)
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Body() body: Record<string, unknown>,
    @Query('hmac') hmac: string,
  ): Promise<void> {
    await this.subscriptionService.handleWebhook(body, hmac ?? '')
  }

  /**
   * PATCH /api/v1/customer/subscription/cancel
   *
   * AC7: Sets autoRenew = false. Subscription stays active until period end.
   */
  @Patch('cancel')
  @UseGuards(CustomerGuard)
  @HttpCode(HttpStatus.OK)
  async cancelSubscription(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: CustomerSubscriptionResponse }> {
    const data = await this.subscriptionService.cancelSubscription(req.user.uid)
    return { data }
  }
}
