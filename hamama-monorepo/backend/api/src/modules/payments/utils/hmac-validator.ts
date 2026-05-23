/**
 * HMAC Validator — Story 4.3 AC4
 *
 * Validates Paymob webhook HMAC signatures.
 * Uses constant-time comparison to prevent timing attacks.
 */
import * as crypto from 'crypto'
import { PAYMOB_CONFIG } from '../paymob.config'

/**
 * Validate Paymob webhook HMAC signature.
 *
 * Paymob computes HMAC-SHA512 over a specific concatenation of transaction fields.
 * We must replicate that exact concatenation order.
 *
 * @param requestBody - The full webhook payload object
 * @param receivedHmac - The HMAC value from the `hmac` query parameter
 * @returns true if the signature is valid
 */
export function validatePaymobHmac(
  requestBody: Record<string, unknown>,
  receivedHmac: string,
): boolean {
  if (!PAYMOB_CONFIG.hmacSecret) {
    return false
  }

  // Validate that receivedHmac is a well-formed 128-character hex string (SHA-512 output).
  // Buffer.from with 'hex' encoding silently ignores invalid characters, which could
  // allow crafted inputs to produce shorter buffers than expected.
  if (!receivedHmac || !/^[0-9a-f]{128}$/i.test(receivedHmac)) {
    return false
  }

  const obj = requestBody['obj'] as Record<string, unknown> | undefined
  if (!obj) return false

  const sourceData = obj['source_data'] as Record<string, unknown> | undefined
  const order = obj['order'] as Record<string, unknown> | undefined

  // Paymob HMAC concatenation order (per Paymob docs):
  // Explicit String() coercion ensures consistent serialisation regardless
  // of whether Paymob sends numbers, booleans, or strings for each field.
  const hmacString = [
    String(obj['amount_cents'] ?? ''),
    String(obj['created_at'] ?? ''),
    String(obj['currency'] ?? ''),
    String(obj['error_occured'] ?? ''),
    String(obj['has_parent_transaction'] ?? ''),
    String(obj['id'] ?? ''),
    String(obj['integration_id'] ?? ''),
    String(obj['is_3d_secure'] ?? ''),
    String(obj['is_auth'] ?? ''),
    String(obj['is_capture'] ?? ''),
    String(obj['is_refunded'] ?? ''),
    String(obj['is_standalone_payment'] ?? ''),
    String(obj['is_voided'] ?? ''),
    String(order?.['id'] ?? ''),
    String(obj['owner'] ?? ''),
    String(obj['pending'] ?? ''),
    String(sourceData?.['pan'] ?? ''),
    String(sourceData?.['sub_type'] ?? ''),
    String(sourceData?.['type'] ?? ''),
    String(obj['success'] ?? ''),
  ].join('')

  const computedHmac = crypto
    .createHmac('sha512', PAYMOB_CONFIG.hmacSecret)
    .update(hmacString)
    .digest('hex')

  // Constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(computedHmac, 'hex'),
      Buffer.from(receivedHmac, 'hex'),
    )
  } catch {
    // Buffers of different lengths — signature definitely invalid
    return false
  }
}
