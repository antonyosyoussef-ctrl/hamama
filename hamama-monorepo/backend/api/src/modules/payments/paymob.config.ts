/**
 * Paymob Configuration — Story 4.3
 *
 * Environment-based configuration for Paymob payment gateway.
 * CRITICAL: API keys and HMAC secret must NEVER be exposed to client.
 */

export const PAYMOB_CONFIG = {
  /** Paymob API base URL */
  baseUrl: process.env['PAYMOB_BASE_URL'] ?? 'https://accept.paymob.com/api',

  /** Paymob API key for authentication */
  apiKey: process.env['PAYMOB_API_KEY'] ?? '',

  /** HMAC secret for webhook signature validation */
  hmacSecret: process.env['PAYMOB_HMAC_SECRET'] ?? '',

  /** Integration ID for Vodafone Cash wallet payments */
  vodafoneIntegrationId: process.env['PAYMOB_VODAFONE_INTEGRATION_ID'] ?? '',

  /** Integration ID for InstaPay bank transfer payments */
  instapayIntegrationId: process.env['PAYMOB_INSTAPAY_INTEGRATION_ID'] ?? '',

  /** Integration ID for International Card (Visa/Mastercard) payments — Story 14-1 */
  intlCardIntegrationId: process.env['PAYMOB_INTL_CARD_INTEGRATION_ID'] ?? process.env['PAYMOB_CARD_INTEGRATION_ID'] ?? '',

  /** Paymob iframe ID for payment collection */
  iframeId: process.env['PAYMOB_IFRAME_ID'] ?? '',

  /** Whitelisted IPs for webhook endpoint (Paymob production IPs) */
  webhookAllowedIps: (process.env['PAYMOB_WEBHOOK_IPS'] ?? '').split(',').filter(Boolean),

  /** HTTP request timeout in milliseconds (NFR-06.3: 3 seconds) */
  httpTimeoutMs: 3000,

  /** Maximum retry attempts for failed API calls */
  maxRetries: 3,

  /** Base delay for exponential backoff (ms) */
  retryBaseDelayMs: 1000,

  /** Currency code for Egypt */
  currency: 'EGP',

  /** Auth token cache TTL in seconds (1 hour) */
  authTokenTtlSeconds: 3600,
}
