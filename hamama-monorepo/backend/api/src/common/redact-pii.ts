/**
 * redactPii — Story 15-2: PII AES-256 Encryption at Rest
 *
 * Deep-traverses any object and replaces known PII field values with
 * '[REDACTED]' before the object is written to logs or Sentry events.
 *
 * Covered keys (case-sensitive, matching Prisma camelCase field names):
 *   phone, phoneHash, displayName, nationalIdObjectKey, selfieObjectKey, rawAddress,
 *   fcmToken, trustedContactPhone
 *
 * Usage:
 *   import { redactPii } from '../common/redact-pii'
 *   logger.log(redactPii({ phone: '+201234567890', orderId: 'abc' }))
 *   // → { phone: '[REDACTED]', orderId: 'abc' }
 *
 * AC4: No plaintext PII in logs or Sentry events.
 */

const PII_KEYS: ReadonlySet<string> = new Set([
  'phone',
  'phoneHash',
  'displayName',
  'nationalIdObjectKey',   // Story 15-3: renamed from nationalIdUrl
  'selfieObjectKey',       // Story 15-3: renamed from selfieUrl
  'rawAddress',
  'fcmToken',
  'trustedContactPhone',
  // Common HTTP field name variants
  'phoneNumber',
  'national_id_url',
  'selfie_url',
  'national_id_object_key',
  'selfie_object_key',
  'raw_address',
  'display_name',
  'phone_hash',
  'trusted_contact_phone',
  'fcm_token',
])

const REDACTED = '[REDACTED]'

/**
 * Returns a deep copy of `input` with all PII field values replaced by '[REDACTED]'.
 * Non-object / non-array values are returned unchanged.
 * Circular references are handled via a WeakSet guard.
 */
export function redactPii<T>(input: T, _seen = new WeakSet()): T {
  if (input === null || typeof input !== 'object') return input

  if (_seen.has(input as object)) return input
  _seen.add(input as object)

  if (Array.isArray(input)) {
    return input.map((item) => redactPii(item, _seen)) as unknown as T
  }

  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (PII_KEYS.has(key)) {
      result[key] = value !== null && value !== undefined ? REDACTED : value
    } else {
      result[key] = redactPii(value, _seen)
    }
  }
  return result as T
}
