/**
 * Payments Controller — Story 4.3
 *
 * POST /api/v1/payments/initiate             — Customer initiates digital payment
 * POST /api/v1/payments/intl-card/initiate   — Story 14-1: International card payment initiation
 * POST /api/v1/payments/webhook              — Paymob webhook callback (IP + HMAC protected)
 * GET  /api/v1/payments/:orderId/status      — Poll payment status
 *
 * Story 12.5: webhook routing extended to delegate wallet top-up events to WalletService.
 */
import { Controller, Post, Get, Body, Param, Query, Req, UseGuards, ParseUUIDPipe, HttpCode, HttpStatus, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common'
import { PaymentsService } from './payments.service'
import { WalletService } from '../wallet/wallet.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { PaymobIpGuard } from './guards/paymob-ip.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { InitiatePaymentDto } from './dto/initiate-payment.dto'
import { IsNotEmpty, IsUUID } from 'class-validator'

class InitiateIntlCardDto {
  @IsUUID()
  @IsNotEmpty()
  orderId!: string
}

@Controller('payments')
export class PaymentsController {
  private readonly logger = new Logger(PaymentsController.name)

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly walletService: WalletService,
  ) {}

  /**
   * POST /api/v1/payments/initiate
   * Customer initiates a digital payment (Vodafone Cash / InstaPay).
   * Called after order creation when payment method is digital.
   */
  @Post('initiate')
  @UseGuards(CustomerGuard)
  async initiatePayment(
    @Body() dto: InitiatePaymentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.paymentsService.initiatePayment(dto.orderId, req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/payments/intl-card/initiate
   * Story 14-1: Customer initiates an international card payment (Visa/Mastercard).
   * Returns Paymob iframe URL for WebView display.
   * No card data is stored — PCI-DSS compliant.
   */
  @Post('intl-card/initiate')
  @UseGuards(CustomerGuard)
  async initiateIntlCardPayment(
    @Body() dto: InitiateIntlCardDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.paymentsService.initiateInternationalCardPayment(dto.orderId, req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/payments/webhook
   * Paymob webhook callback — processes payment confirmations/rejections.
   *
   * Routes to WalletService for wallet top-up events (merchant_order_id starts with 'wallet_topup_').
   * All other events are handled by PaymentsService.
   *
   * SECURITY:
   * - PaymobIpGuard: rejects non-whitelisted IPs
   * - HMAC validation inside each service (from query param)
   * - No Firebase auth guard — Paymob calls this directly
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PaymobIpGuard)
  async handleWebhook(
    @Body() body: Record<string, unknown>,
    @Query('hmac') hmac: string | undefined,
  ) {
    // Reject immediately if HMAC query param is missing — no need to parse body
    if (!hmac) {
      this.logger.warn('Webhook received without hmac query parameter')
      throw new BadRequestException({ message: 'Missing hmac signature', code: 'MISSING_HMAC' })
    }

    // Route based on merchant_order_id prefix (Story 12.5)
    const obj = body['obj'] as Record<string, unknown> | undefined
    const orderObj = obj?.['order'] as Record<string, unknown> | undefined
    const merchantOrderId = String(orderObj?.['merchant_order_id'] ?? '')

    if (WalletService.isWalletTopUp(merchantOrderId)) {
      try {
        await this.walletService.handleTopUpWebhook(body, hmac)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg === 'WALLET_HMAC_INVALID') {
          throw new UnauthorizedException({ message: 'Invalid webhook signature', code: 'INVALID_HMAC' })
        }
        throw err
      }
      return { data: { received: true } }
    }

    await this.paymentsService.handleWebhook(body, hmac)
    return { data: { received: true } }
  }

  /**
   * GET /api/v1/payments/:orderId/status
   * Customer polls payment status while waiting for webhook.
   */
  @Get(':orderId/status')
  @UseGuards(CustomerGuard)
  async getPaymentStatus(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.paymentsService.getPaymentStatus(orderId, req.user.uid)
    return { data }
  }
}
