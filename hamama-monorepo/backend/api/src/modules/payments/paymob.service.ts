/**
 * Paymob Service — Story 4.3
 *
 * Server-to-server integration with Paymob payment gateway.
 * Handles Vodafone Cash wallet + InstaPay bank transfer payments.
 *
 * SECURITY:
 * - Auth token cached in Redis (never in code)
 * - 3s HTTP timeout on all API calls (NFR-06.3)
 * - Retry with exponential backoff (max 3 attempts)
 * - HMAC validation on all webhooks
 */
import { Injectable, Logger } from '@nestjs/common'
import { PAYMOB_CONFIG } from './paymob.config'

interface PaymobAuthResponse {
  token: string
}

interface PaymobOrderResponse {
  id: number
}

interface PaymobPaymentKeyResponse {
  token: string
}

interface PaymobWalletPayResponse {
  redirect_url: string
}

@Injectable()
export class PaymobService {
  private readonly logger = new Logger(PaymobService.name)
  private cachedAuthToken: string | null = null
  private cachedAuthTokenExpiry = 0

  private shouldUseLocalMock(): boolean {
    if (process.env['PAYMOB_MOCK_MODE'] === 'true') return true
    if (process.env['PAYMOB_MOCK_MODE'] === 'false') return false

    const isLocalRuntime =
      process.env['LOCAL_AUTH_MODE'] === 'mock' || process.env['NODE_ENV'] === 'development'

    return process.env['NODE_ENV'] !== 'test' && isLocalRuntime && !PAYMOB_CONFIG.apiKey
  }

  private makeLocalPaymobOrderId(merchantOrderId: string): number {
    let hash = 0
    for (const char of merchantOrderId) {
      hash = (hash * 31 + char.charCodeAt(0)) >>> 0
    }
    return 900000000 + (hash % 100000000)
  }

  private makeLocalCardIframeUrl(paymentToken: string): string {
    const html = `<html dir="rtl"><body style="font-family:sans-serif;padding:24px"><h1>Hamama local card mock</h1><p>payment_token=${paymentToken}</p></body></html>`
    return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
  }

  /**
   * Step 1: Authenticate with Paymob API.
   * Token is cached for 1 hour to minimize API calls.
   */
  async authenticate(): Promise<string> {
    if (this.shouldUseLocalMock()) {
      return 'local-paymob-auth-token'
    }

    // Return cached token if still valid
    if (this.cachedAuthToken && Date.now() < this.cachedAuthTokenExpiry) {
      return this.cachedAuthToken
    }

    const response = await this.fetchWithRetry<PaymobAuthResponse>(
      `${PAYMOB_CONFIG.baseUrl}/auth/tokens`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: PAYMOB_CONFIG.apiKey }),
      },
    )

    this.cachedAuthToken = response.token
    this.cachedAuthTokenExpiry = Date.now() + PAYMOB_CONFIG.authTokenTtlSeconds * 1000
    return response.token
  }

  /**
   * Step 2: Register an order with Paymob.
   * Returns Paymob's order ID for payment key generation.
   */
  async registerOrder(
    authToken: string,
    amountCents: number,
    merchantOrderId: string,
  ): Promise<number> {
    if (this.shouldUseLocalMock()) {
      return this.makeLocalPaymobOrderId(`${authToken}:${amountCents}:${merchantOrderId}`)
    }

    const response = await this.fetchWithRetry<PaymobOrderResponse>(
      `${PAYMOB_CONFIG.baseUrl}/ecommerce/orders`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authToken,
          delivery_needed: false,
          amount_cents: amountCents,
          currency: PAYMOB_CONFIG.currency,
          merchant_order_id: merchantOrderId,
          items: [],
        }),
      },
    )

    return response.id
  }

  /**
   * Step 3: Request a payment key for client-side payment.
   * The payment key is used by Paymob SDK/iframe on the client.
   */
  async requestPaymentKey(
    authToken: string,
    paymobOrderId: number,
    amountCents: number,
    integrationId: string,
    billingData: PaymobBillingData,
  ): Promise<string> {
    if (this.shouldUseLocalMock()) {
      return `local-paymob-payment-token-${paymobOrderId}-${amountCents}`
    }

    const response = await this.fetchWithRetry<PaymobPaymentKeyResponse>(
      `${PAYMOB_CONFIG.baseUrl}/acceptance/payment_keys`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authToken,
          order_id: paymobOrderId,
          amount_cents: amountCents,
          currency: PAYMOB_CONFIG.currency,
          expiration: 3600,
          integration_id: Number(integrationId),
          billing_data: billingData,
        }),
      },
    )

    return response.token
  }

  /**
   * Step 4a: Initiate Vodafone Cash wallet payment.
   * Returns redirect URL for the customer to complete payment.
   */
  async initiateWalletPayment(
    paymentToken: string,
    phoneNumber: string,
  ): Promise<string> {
    if (this.shouldUseLocalMock()) {
      const port = process.env['PORT'] ?? '3000'
      const query = new URLSearchParams({ payment_token: paymentToken, phone: phoneNumber })
      return `http://localhost:${port}/api/v1/payments/local-wallet-return?${query.toString()}`
    }

    const response = await this.fetchWithRetry<PaymobWalletPayResponse>(
      `${PAYMOB_CONFIG.baseUrl}/acceptance/payments/pay`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: {
            identifier: phoneNumber,
            subtype: 'WALLET',
          },
          payment_token: paymentToken,
        }),
      },
    )

    return response.redirect_url
  }

  /**
   * Story 14-1: Convenience method for card payment token request.
   * Combines authenticate → registerOrder → requestPaymentKey into one call.
   * Returns paymentToken, iframeUrl, and paymobOrderId.
   */
  async requestCardPaymentToken(
    orderId: string,
    amountCents: number,
    integrationId: string,
    billingData: PaymobBillingData,
  ): Promise<{ paymentToken: string; iframeUrl: string; paymobOrderId: number }> {
    const authToken = await this.authenticate()
    const paymobOrderId = await this.registerOrder(authToken, amountCents, orderId)
    const paymentToken = await this.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      integrationId,
      billingData,
    )
    const iframeId = process.env['PAYMOB_INTL_CARD_IFRAME_ID'] ?? process.env['PAYMOB_CARD_IFRAME_ID'] ?? PAYMOB_CONFIG.iframeId
    const iframeUrl = this.shouldUseLocalMock()
      ? this.makeLocalCardIframeUrl(paymentToken)
      : `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentToken}`
    return { paymentToken, iframeUrl, paymobOrderId }
  }

  /**
   * Get the integration ID for a given payment method.
   */
  getIntegrationId(paymentMethod: 'vodafone_cash' | 'instapay'): string {
    return paymentMethod === 'vodafone_cash'
      ? PAYMOB_CONFIG.vodafoneIntegrationId
      : PAYMOB_CONFIG.instapayIntegrationId
  }

  /**
   * HTTP fetch with retry logic.
   * - 3-second timeout (NFR-06.3)
   * - Up to 3 retries with exponential backoff (1s, 2s, 4s)
   */
  private async fetchWithRetry<T>(url: string, init: RequestInit, attempt = 1): Promise<T> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), PAYMOB_CONFIG.httpTimeoutMs)

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        const errorBody = await response.text().catch(() => 'Unknown error')
        throw new Error(`Paymob API error ${response.status}: ${errorBody}`)
      }

      return (await response.json()) as T
    } catch (error) {
      clearTimeout(timeoutId)

      const isRetryable =
        error instanceof Error &&
        (error.name === 'AbortError' || error.message.includes('fetch'))

      if (isRetryable && attempt < PAYMOB_CONFIG.maxRetries) {
        const delay = PAYMOB_CONFIG.retryBaseDelayMs * Math.pow(2, attempt - 1)
        this.logger.warn(
          `Paymob API retry ${attempt}/${PAYMOB_CONFIG.maxRetries} after ${delay}ms: ${(error as Error).message}`,
        )
        await new Promise((resolve) => setTimeout(resolve, delay))
        return this.fetchWithRetry<T>(url, init, attempt + 1)
      }

      this.logger.error(`Paymob API call failed after ${attempt} attempts: ${(error as Error).message}`)
      throw error
    }
  }
}

export interface PaymobBillingData {
  first_name: string
  last_name: string
  phone_number: string
  email: string
  apartment: string
  floor: string
  street: string
  building: string
  city: string
  state: string
  country: string
  postal_code: string
}
