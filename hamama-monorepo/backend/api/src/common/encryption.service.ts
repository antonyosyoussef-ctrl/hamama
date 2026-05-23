/**
 * EncryptionService — Story 15-2: PII AES-256 Encryption at Rest
 *
 * Provides application-layer encryption for all PII fields:
 *   - AES-256-GCM: confidentiality + integrity (auth tag prevents tampering)
 *   - Random 12-byte IV per encrypt() call — never reused with the same key
 *   - Stored format: `iv_b64:authTag_b64:ciphertext_b64` (colon-delimited, base64)
 *   - HMAC-SHA256 for deterministic phone lookup (`phoneHash`)
 *
 * Key source: APP_ENCRYPTION_KEY env var — exactly 32 bytes (64 hex chars).
 * Validated at startup; throws if missing or wrong length.
 *
 * NFR-02.2: AES-256 for all PII at rest.
 * NFR-02.7: Egypt Data Protection Law 151/2020.
 */

import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import * as crypto from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const AUTH_TAG_BYTES = 16
const KEY_BYTES = 32
const KEY_HEX_LENGTH = KEY_BYTES * 2 // 64 hex chars

/** Tombstone markers — stored as plaintext, returned as-is on decrypt */
const TOMBSTONES = new Set(['[DELETED]'])

/** Separator used in the stored format: iv:authTag:ciphertext */
const SEP = ':'

@Injectable()
export class EncryptionService implements OnModuleInit {
  private readonly logger = new Logger(EncryptionService.name)
  private key!: Buffer

  onModuleInit(): void {
    const keyHex = process.env['APP_ENCRYPTION_KEY']

    if (!keyHex) {
      throw new Error(
        '[EncryptionService] APP_ENCRYPTION_KEY is not set. ' +
        "Generate a 32-byte key: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
      )
    }

    if (keyHex.length !== KEY_HEX_LENGTH) {
      throw new Error(
        `[EncryptionService] APP_ENCRYPTION_KEY must be exactly ${KEY_HEX_LENGTH} hex characters ` +
        `(32 bytes). Got ${keyHex.length} chars.`,
      )
    }

    if (!/^[0-9a-fA-F]+$/.test(keyHex)) {
      throw new Error('[EncryptionService] APP_ENCRYPTION_KEY must be a valid hex string.')
    }

    this.key = Buffer.from(keyHex, 'hex')
    this.logger.log('Encryption key loaded successfully')
  }

  /**
   * Encrypts a plaintext string with AES-256-GCM.
   * Returns `iv_b64:authTag_b64:ciphertext_b64`.
   * A fresh random 12-byte IV is generated for every call.
   */
  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(IV_BYTES)
    const cipher = crypto.createCipheriv(ALGORITHM, this.key, iv)

    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ])
    const authTag = cipher.getAuthTag()

    return [
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext.toString('base64'),
    ].join(SEP)
  }

  /**
   * Decrypts a value previously encrypted by encrypt().
   *
   * Graceful fallbacks:
   *   - Tombstone markers (e.g. `[DELETED]`) are returned as-is
   *   - Values that don't match the stored format are returned as-is
   *     (backward-compatibility with plaintext rows during migration)
   *
   * Throws `DecryptionError` only on auth-tag mismatch (active tampering).
   */
  decrypt(value: string): string {
    if (TOMBSTONES.has(value)) return value

    const parts = value.split(SEP)
    if (parts.length !== 3) {
      // Not encrypted ciphertext — plaintext row (pre-migration), return as-is
      return value
    }

    const [ivB64, authTagB64, ctB64] = parts as [string, string, string]

    let iv: Buffer
    let authTag: Buffer
    let ciphertext: Buffer

    try {
      iv = Buffer.from(ivB64, 'base64')
      authTag = Buffer.from(authTagB64, 'base64')
      ciphertext = Buffer.from(ctB64, 'base64')
    } catch {
      // Malformed base64 — treat as plaintext
      return value
    }

    if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
      // Wrong buffer lengths — treat as plaintext
      return value
    }

    const decipher = crypto.createDecipheriv(ALGORITHM, this.key, iv)
    decipher.setAuthTag(authTag)

    try {
      const plaintext = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ])
      return plaintext.toString('utf8')
    } catch (err) {
      const error = new Error(
        `[EncryptionService] GCM auth-tag mismatch — data may have been tampered with: ${String(err)}`,
      )
      error.name = 'DecryptionError'
      throw error
    }
  }

  /**
   * HMAC-SHA256 of a value — deterministic, used for `phoneHash` equality lookup.
   * Value is normalised (trimmed, lowercased) before hashing.
   */
  hmac(value: string): string {
    return crypto
      .createHmac('sha256', this.key)
      .update(value.trim().toLowerCase())
      .digest('hex')
  }

  /**
   * Returns true if a value appears to be encrypted ciphertext.
   * Used by migration scripts to skip already-encrypted rows (idempotency).
   * Tombstones ([DELETED]) and plaintext values return false.
   */
  isEncrypted(value: string): boolean {
    if (TOMBSTONES.has(value)) return false
    const parts = value.split(SEP)
    if (parts.length !== 3) return false
    return parts.every((p) => p.length > 0)
  }
}
