/**
 * rotate-encryption-key.ts — Story 15-2: Rotate AES-256 encryption key
 *
 * Run via:  npm run encryption:rotate
 *
 * Re-encrypts all encrypted PII from OLD_ENCRYPTION_KEY to APP_ENCRYPTION_KEY.
 * Processes in pages of 100 rows. Safe to re-run — uses isEncrypted() check
 * and skips tombstone [DELETED] values.
 *
 * Prerequisites:
 *   APP_ENCRYPTION_KEY = new key (64-char hex)
 *   OLD_ENCRYPTION_KEY = current/old key (64-char hex)
 */

import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import * as crypto from 'crypto'

// ── Inline helpers ────────────────────────────────────────────────────────────

function getKey(envVar: string): Buffer {
  const hex = process.env[envVar]
  if (!hex || hex.length !== 64) {
    throw new Error(`${envVar} must be a 64-character hex string. Missing or invalid.`)
  }
  return Buffer.from(hex, 'hex')
}

function isEncrypted(value: string): boolean {
  const parts = value.split(':')
  return parts.length === 3 && parts.every((p) => p.length > 0)
}

function decrypt(encryptedValue: string, key: Buffer): string {
  const [ivB64, authTagB64, ciphertextB64] = encryptedValue.split(':')
  const iv = Buffer.from(ivB64, 'base64')
  const authTag = Buffer.from(authTagB64, 'base64')
  const ciphertext = Buffer.from(ciphertextB64, 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(authTag)
  return decipher.update(ciphertext) + decipher.final('utf8')
}

function encrypt(value: string, key: Buffer): string {
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`
}

function hmac(value: string, key: Buffer): string {
  return crypto
    .createHmac('sha256', key)
    .update(value.trim().toLowerCase())
    .digest('hex')
}

function reEncrypt(value: string, oldKey: Buffer, newKey: Buffer): string {
  const plaintext = decrypt(value, oldKey)
  return encrypt(plaintext, newKey)
}

// ─────────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 100

async function rotateUsers(prisma: PrismaClient, oldKey: Buffer, newKey: Buffer) {
  let processed = 0
  let rotated = 0
  let cursor: string | undefined = undefined
  console.log('🔄  Rotating users...')

  while (true) {
    const users = await prisma.user.findMany({
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, phone: true, displayName: true },
    })

    if (users.length === 0) break
    cursor = users[users.length - 1].id

    for (const user of users) {
      const updates: Record<string, unknown> = {}

      if (user.phone && isEncrypted(user.phone)) {
        const plain = decrypt(user.phone, oldKey)
        updates.phone = encrypt(plain, newKey)
        updates.phoneHash = hmac(plain, newKey)
      }

      if (user.displayName && isEncrypted(user.displayName)) {
        updates.displayName = reEncrypt(user.displayName, oldKey, newKey)
      }

      if (Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates })
        rotated++
      }

      processed++
    }

    console.log(`  ↳ processed ${processed} users (${rotated} re-encrypted)`)
  }

  console.log(`✅  Users done — ${rotated} rotated out of ${processed}`)
}

async function rotateCustomerAddresses(prisma: PrismaClient, oldKey: Buffer, newKey: Buffer) {
  let processed = 0
  let rotated = 0
  let cursor: string | undefined = undefined
  console.log('🔄  Rotating customer_addresses...')

  while (true) {
    const addrs = await prisma.customerAddress.findMany({
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      where: { rawAddress: { not: null } },
      select: { id: true, rawAddress: true },
    })

    if (addrs.length === 0) break
    cursor = addrs[addrs.length - 1].id

    for (const addr of addrs) {
      if (addr.rawAddress && isEncrypted(addr.rawAddress)) {
        await prisma.customerAddress.update({
          where: { id: addr.id },
          data: { rawAddress: reEncrypt(addr.rawAddress, oldKey, newKey) },
        })
        rotated++
      }
      processed++
    }

    console.log(`  ↳ processed ${processed} addresses (${rotated} re-encrypted)`)
  }

  console.log(`✅  Addresses done — ${rotated} rotated out of ${processed}`)
}

async function rotateDrivers(prisma: PrismaClient, oldKey: Buffer, newKey: Buffer) {
  let processed = 0
  let rotated = 0
  let cursor: string | undefined = undefined
  console.log('🔄  Rotating drivers...')

  while (true) {
    const drivers = await prisma.driver.findMany({
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, nationalIdUrl: true, selfieUrl: true },
    })

    if (drivers.length === 0) break
    cursor = drivers[drivers.length - 1].id

    for (const driver of drivers) {
      const updates: Record<string, unknown> = {}

      if (driver.nationalIdUrl && isEncrypted(driver.nationalIdUrl)) {
        updates.nationalIdUrl = reEncrypt(driver.nationalIdUrl, oldKey, newKey)
      }
      if (driver.selfieUrl && isEncrypted(driver.selfieUrl)) {
        updates.selfieUrl = reEncrypt(driver.selfieUrl, oldKey, newKey)
      }

      if (Object.keys(updates).length > 0) {
        await prisma.driver.update({ where: { id: driver.id }, data: updates })
        rotated++
      }

      processed++
    }

    console.log(`  ↳ processed ${processed} drivers (${rotated} re-encrypted)`)
  }

  console.log(`✅  Drivers done — ${rotated} rotated out of ${processed}`)
}

async function main() {
  const oldKey = getKey('OLD_ENCRYPTION_KEY')
  const newKey = getKey('APP_ENCRYPTION_KEY')

  if (oldKey.equals(newKey)) {
    console.error('OLD_ENCRYPTION_KEY and APP_ENCRYPTION_KEY are identical — nothing to rotate.')
    process.exit(1)
  }

  const prisma = new PrismaClient()

  try {
    await rotateUsers(prisma, oldKey, newKey)
    await rotateCustomerAddresses(prisma, oldKey, newKey)
    await rotateDrivers(prisma, oldKey, newKey)
    console.log('\n🎉  Key rotation complete! Update APP_ENCRYPTION_KEY in all environments.')
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error('Key rotation failed:', err)
  process.exit(1)
})
