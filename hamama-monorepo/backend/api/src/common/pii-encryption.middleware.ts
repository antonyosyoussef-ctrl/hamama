/**
 * PII Encryption Middleware — Story 15-2: PII AES-256 Encryption at Rest
 *
 * Prisma $use middleware that transparently encrypts PII fields on write
 * and decrypts them on read. Callers receive plaintext; no manual decrypt
 * calls are required at the service or controller layer.
 *
 * Encrypted fields:
 *   User:            phone, displayName
 *   Driver:          nationalIdObjectKey, selfieObjectKey
 *   CustomerAddress: rawAddress
 *
 * phoneHash is automatically maintained when User.phone is written:
 *   phoneHash = HMAC-SHA256(normalise(phone))
 *
 * Middleware order: runs BEFORE any other middleware that reads PII fields.
 *
 * NFR-02.2: All PII must be encrypted at rest using AES-256.
 */

import type { Prisma } from '@prisma/client'
import type { EncryptionService } from './encryption.service'

// ─── PII Field Registry ────────────────────────────────────────────────────────

/**
 * Maps Prisma model name → list of field names that should be encrypted at rest.
 * Add new fields here as the schema grows.
 */
const PII_FIELDS: Record<string, string[]> = {
  User: ['phone', 'displayName'],
  Driver: ['nationalIdObjectKey', 'selfieObjectKey'],  // Story 15-3: renamed from nationalIdUrl/selfieUrl
  CustomerAddress: ['rawAddress'],
}

/** Normalise a phone number for consistent HMAC hashing */
function normalisePhone(phone: string): string {
  return phone.trim().toLowerCase()
}

/** Encrypt all PII fields present in a data object for the given model */
function encryptPiiFields(
  model: string,
  data: Record<string, unknown>,
  enc: EncryptionService,
): void {
  const fields = PII_FIELDS[model]
  if (!fields) return

  for (const field of fields) {
    const value = data[field]
    if (typeof value === 'string') {
      // Skip tombstone values — [DELETED] must NOT be re-encrypted.
      // Clear phoneHash when phone is being tombstoned (AC6).
      if (value === '[DELETED]') {
        if (field === 'phone' && model === 'User') {
          data['phoneHash'] = null
        }
        continue
      }

      data[field] = enc.encrypt(value)

      // Maintain phoneHash whenever phone is written
      if (field === 'phone' && model === 'User') {
        data['phoneHash'] = enc.hmac(normalisePhone(value))
      }
    }
  }
}

/** Decrypt all PII fields present in a result object for the given model */
function decryptPiiFields(
  model: string,
  result: Record<string, unknown>,
  enc: EncryptionService,
): void {
  const fields = PII_FIELDS[model]
  if (!fields) return

  for (const field of fields) {
    const value = result[field]
    if (typeof value === 'string') {
      result[field] = enc.decrypt(value)
    }
  }
}

/** Recursively decrypt PII fields in any included/nested relation results */
function decryptNestedResults(
  result: unknown,
  enc: EncryptionService,
): void {
  if (Array.isArray(result)) {
    for (const item of result) decryptNestedResults(item, enc)
    return
  }

  if (result !== null && typeof result === 'object') {
    const obj = result as Record<string, unknown>

    // Check if this object has PII fields for any known model
    for (const [model, fields] of Object.entries(PII_FIELDS)) {
      const hasAnyField = fields.some((f) => f in obj)
      if (hasAnyField) {
        decryptPiiFields(model, obj, enc)
      }
    }

    // Recurse into nested objects
    for (const value of Object.values(obj)) {
      if (value !== null && typeof value === 'object') {
        decryptNestedResults(value, enc)
      }
    }
  }
}

/**
 * Registers the PII encryption/decryption middleware on a Prisma client.
 *
 * @param prisma  The PrismaClient instance (must support `$use`)
 * @param enc     The EncryptionService instance
 */
export function registerPiiMiddleware(
  prisma: { $use: (middleware: Prisma.Middleware) => void },
  enc: EncryptionService,
): void {
  prisma.$use(async (params, next) => {
    const model = params.model as string | undefined

    // ── Write path: encrypt before DB write ──────────────────────────────────
    if (
      model &&
      (params.action === 'create' ||
        params.action === 'update' ||
        params.action === 'upsert')
    ) {
      const data: Record<string, unknown> | undefined =
        params.action === 'upsert'
          ? (params.args as { create?: Record<string, unknown>; update?: Record<string, unknown> }).create ??
            (params.args as { create?: Record<string, unknown>; update?: Record<string, unknown> }).update
          : (params.args as { data?: Record<string, unknown> }).data

      if (data) {
        encryptPiiFields(model, data, enc)
      }
    }

    // ── Continue to DB ────────────────────────────────────────────────────────
    const result: unknown = await next(params)

    // ── Read path: decrypt after DB read ─────────────────────────────────────
    if (
      model &&
      (params.action === 'findUnique' ||
        params.action === 'findUniqueOrThrow' ||
        params.action === 'findFirst' ||
        params.action === 'findFirstOrThrow' ||
        params.action === 'findMany' ||
        params.action === 'create' ||
        params.action === 'update' ||
        params.action === 'upsert')
    ) {
      if (result !== null && result !== undefined) {
        decryptNestedResults(result, enc)
      }
    }

    return result
  })
}
