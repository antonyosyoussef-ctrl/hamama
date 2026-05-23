/**
 * Payments Service — Story 4.3 + Story 15-1
 *
 * Orchestrates digital payment flows through Paymob.
 * Handles initiation, webhook processing, and status queries.
 *
 * Story 15-1 additions:
 * - Enqueues payment-retry job after Vodafone Cash / InstaPay initiation
 * - Paymob requestPaymentKey wrapped with retryWithBackoff (3 attempts, 5s intervals)
 * - Idempotency: merchant_order_id suffixed with attempt number for Paymob deduplication
 *
 * CRITICAL SECURITY:
 * - HMAC validation on every webhook
 * - InstaPay transaction reference validated before confirming (NFR-06.4)
 * - No order confirmation on unverified transactions
 */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  Logger,
  Optional,
} from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService } from './paymob.service'
import { OrdersService } from '../orders/orders.service'
import type { PaymobBillingData } from './paymob.service'
import { validatePaymobHmac } from './utils/hmac-validator'
import { PAYMOB_CONFIG } from './paymob.config'
import { retryWithBackoff } from '../../common/retry.util'
import {
  PAYMENT_RETRY_QUEUE,
  PAYMENT_RETRY_DELAY_MS,
  type PaymentRetryJobData,
} from './payment-retry.processor'
import type {
  InitiatePaymentResponse,
  PaymentStatusResponse,
  InternationalCardPaymentInitResponse,
} from '@hamama/shared-types'

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymobService: PaymobService,
    private readonly ordersService: OrdersService,
    @Optional() @InjectQueue(PAYMENT_RETRY_QUEUE) private readonly retryQueue: Queue<PaymentRetryJobData> | null,
  ) {}

  /**
   * Initiate a digital payment for an existing order.
   *
   * Flow:
   * 1. Validate order exists, belongs to customer, has pending_payment status
   * 2. Authenticate with Paymob
   * 3. Register order with Paymob
   * 4. Get payment key
   * 5. For Vodafone Cash: initiate wallet payment
   * 6. Return payment token for client use
   */
  async initiatePayment(
    orderId: string,
    customerId: string,
  ): Promise<InitiatePaymentResponse> {
    // 1. Validate order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    if (order.paymentStatus !== 'pending_payment') {
      throw new BadRequestException({
        message: 'Order is not awaiting payment',
        code: 'INVALID_PAYMENT_STATUS',
      })
    }

    const paymentMethod = order.paymentMethod as 'vodafone_cash' | 'instapay'
    if (paymentMethod !== 'vodafone_cash' && paymentMethod !== 'instapay') {
      throw new BadRequestException({
        message: 'Order does not use a digital payment method',
        code: 'NOT_DIGITAL_PAYMENT',
      })
    }

    // 2. Authenticate with Paymob
    const authToken = await this.paymobService.authenticate()

    // 3. Register order (amount in piasters/cents)
    const amountCents = Math.round(Number(order.totalAmount) * 100)
    if (amountCents <= 0) {
      throw new BadRequestException({
        message: 'Invalid order amount',
        code: 'INVALID_AMOUNT',
      })
    }
    const paymobOrderId = await this.paymobService.registerOrder(
      authToken,
      amountCents,
      orderId,
    )

    // 4. Get payment key — Story 15-1: wrapped in retryWithBackoff (3 attempts, 5s intervals)
    const integrationId = this.paymobService.getIntegrationId(paymentMethod)
    const billingData: PaymobBillingData = {
      first_name: 'Customer',
      last_name: 'N/A',
      phone_number: order.customer.phone ?? '',
      email: 'customer@hamama.app',
      apartment: 'N/A',
      floor: 'N/A',
      street: 'N/A',
      building: 'N/A',
      city: 'Cairo',
      state: 'Cairo',
      country: 'EG',
      postal_code: '00000',
    }

    let paymentToken: string
    try {
      paymentToken = await retryWithBackoff(
        () => this.paymobService.requestPaymentKey(authToken, paymobOrderId, amountCents, integrationId, billingData),
        { attempts: 3, delayMs: 5000 },
      )
    } catch (err) {
      this.logger.error(`Paymob requestPaymentKey failed after 3 attempts for order ${orderId}`, err)
      throw new BadRequestException({
        message: 'Payment gateway unavailable — please try again',
        code: 'PAYMENT_GATEWAY_UNAVAILABLE',
      })
    }

    // 5. Store Paymob order ID and payment token on the order
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        paymobOrderId: String(paymobOrderId),
        paymentIntentToken: paymentToken,
      },
    })

    // 6. For Vodafone Cash: initiate wallet payment and get redirect URL
    let redirectUrl: string | undefined
    if (paymentMethod === 'vodafone_cash' && order.customer.phone) {
      redirectUrl = await this.paymobService.initiateWalletPayment(
        paymentToken,
        order.customer.phone,
      )
    }

    // Story 15-1 AC1: enqueue retry-check job for Vodafone Cash / InstaPay
    // Processor checks 20s later if webhook was received; retries up to 3 times
    if (this.retryQueue) {
      await this.retryQueue.add(
        'check-payment',
        { orderId, paymentMethod, attempt: 1 },
        { delay: PAYMENT_RETRY_DELAY_MS },
      )
    }

    return {
      orderId,
      paymentMethod,
      paymobOrderId: String(paymobOrderId),
      paymentToken,
      ...(redirectUrl !== undefined ? { redirectUrl } : {}),
      ...(paymentMethod === 'instapay' ? { iframeId: PAYMOB_CONFIG.iframeId } : {}),
    } as InitiatePaymentResponse
  }

  /**
   * Handle Paymob webhook callback.
   *
   * SECURITY:
   * - HMAC signature validated first
   * - InstaPay: transaction reference validated (NFR-06.4)
   * - Idempotent: duplicate webhooks for same transaction are ignored
   */
  async handleWebhook(
    payload: Record<string, unknown>,
    hmacSignature: string,
  ): Promise<void> {
    // 1. Validate HMAC signature
    if (!validatePaymobHmac(payload, hmacSignature)) {
      this.logger.warn('Invalid HMAC signature on webhook')
      throw new UnauthorizedException({
        message: 'Invalid webhook signature',
        code: 'INVALID_HMAC',
      })
    }

    const obj = payload['obj'] as Record<string, unknown>
    if (!obj) {
      throw new BadRequestException({
        message: 'Invalid webhook payload',
        code: 'INVALID_PAYLOAD',
      })
    }

    const paymobOrderId = String((obj['order'] as Record<string, unknown>)?.['id'] ?? '')
    const success = obj['success'] === true
    const transactionId = String(obj['id'] ?? '')
    const sourceData = obj['source_data'] as Record<string, unknown> | undefined

    // Validate that a successful payment always carries a transaction ID
    if (success && !transactionId) {
      this.logger.error(`Successful Paymob webhook missing transaction ID for order ${paymobOrderId}`)
      // Cannot safely confirm without a transaction reference — treat as failure
      const orderForFail = await this.prisma.order.findFirst({ where: { paymobOrderId } })
      if (orderForFail) await this.failOrder(orderForFail.id, orderForFail.customerId)
      return
    }

    // 2. Find the order by Paymob order ID
    const order = await this.prisma.order.findFirst({
      where: { paymobOrderId },
    })

    if (!order) {
      this.logger.warn(`Webhook for unknown Paymob order: ${paymobOrderId}`)
      return // Don't throw — Paymob may retry
    }

    // 3. Idempotency: skip if already processed
    if (order.paymentStatus === 'payment_confirmed' || order.paymentStatus === 'payment_failed') {
      this.logger.log(`Duplicate webhook for order ${order.id}, status already ${order.paymentStatus}`)
      return
    }

    // 4. Handle success or failure
    if (success) {
      // NFR-06.4: For InstaPay, validate transaction reference
      if (order.paymentMethod === 'instapay') {
        const txnNo = (obj['data'] as Record<string, unknown>)?.['transaction_no']
        if (!txnNo) {
          this.logger.error(`InstaPay payment missing transaction reference for order ${order.id}`)
          await this.failOrder(order.id, order.customerId)
          return
        }
      }

      // Story 14-1: For international_card, extract maskedCard + cardBrand before confirming
      if (order.paymentMethod === 'international_card') {
        const cardNum = String(obj['card_num'] ?? '')
        const maskedCard = cardNum.length >= 4 ? cardNum.slice(-4) : cardNum
        const sourceData = obj['source_data'] as Record<string, unknown> | undefined
        const rawBrand = String(sourceData?.['sub_type'] ?? '').toLowerCase()
        const cardBrand = rawBrand === 'visa' ? 'visa' : rawBrand === 'mastercard' ? 'mastercard' : 'other'
        await this.prisma.order.update({
          where: { id: order.id },
          data: { maskedCard, cardBrand },
        })
      }

      await this.confirmOrder(order.id, order.customerId, transactionId)
    } else {
      await this.failOrder(order.id, order.customerId)
    }
  }

  /**
   * Story 14-1: Initiate an international card payment (Visa/Mastercard) via Paymob iframe.
   *
   * - Validates order belongs to customer with `international_card` paymentMethod
   * - Calls Paymob Auth → Order Registration → Payment Key in one combined call
   * - Stores paymobOrderId on the order (needed for main webhook lookup)
   * - Returns iframeUrl for WebView display
   * - No card data is stored (PCI-DSS scope minimisation)
   */
  async initiateInternationalCardPayment(
    orderId: string,
    customerId: string,
  ): Promise<InternationalCardPaymentInitResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    if (order.paymentMethod !== 'international_card') {
      throw new BadRequestException({
        message: 'Order does not use international card payment',
        code: 'NOT_INTL_CARD_PAYMENT',
      })
    }

    const amountCents = Math.round(Number(order.totalAmount) * 100)
    if (amountCents <= 0) {
      throw new BadRequestException({ message: 'Invalid order amount', code: 'INVALID_AMOUNT' })
    }

    const billingData: PaymobBillingData = {
      first_name: 'Customer',
      last_name: 'N/A',
      phone_number: order.customer.phone ?? '',
      email: 'customer@hamama.app',
      apartment: 'N/A',
      floor: 'N/A',
      street: 'N/A',
      building: 'N/A',
      city: 'Cairo',
      state: 'Cairo',
      country: 'EG',
      postal_code: '00000',
    }

    const integrationId = PAYMOB_CONFIG.intlCardIntegrationId
    const { paymentToken, iframeUrl, paymobOrderId } =
      await this.paymobService.requestCardPaymentToken(orderId, amountCents, integrationId, billingData)

    // Store paymobOrderId so the main webhook can locate the order
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        paymobOrderId: String(paymobOrderId),
        paymentIntentToken: paymentToken,
      },
    })

    return { paymentToken, iframeUrl }
  }

  /**
   * Get current payment status for an order.
   */
  async getPaymentStatus(orderId: string, customerId: string): Promise<PaymentStatusResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    return {
      orderId: order.id,
      paymentStatus: (order.paymentStatus ?? 'pending_payment') as PaymentStatusResponse['paymentStatus'],
      paymentMethod: order.paymentMethod as PaymentStatusResponse['paymentMethod'],
    }
  }

  /**
   * Confirm digital payment — delegates to OrdersService.
   */
  private async confirmOrder(
    orderId: string,
    _customerId: string,
    paymobTransactionId: string,
  ): Promise<void> {
    await this.ordersService.confirmDigitalPayment(orderId, paymobTransactionId)
  }

  /**
   * Fail digital payment — delegates to OrdersService.
   */
  private async failOrder(orderId: string, _customerId: string): Promise<void> {
    await this.ordersService.failDigitalPayment(orderId)
  }

}

