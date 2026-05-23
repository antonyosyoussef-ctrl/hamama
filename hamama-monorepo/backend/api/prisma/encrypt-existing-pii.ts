/**
 * encrypt-existing-pii.ts — Story 15-2: Batch-encrypt plaintext PII rows
 *
 * Run via:  npm run encryption:migrate-existing
 *
 * Reads users and customer_addresses in pages of 100, skips rows that are
 * already encrypted (piiEncrypted flag or isEncrypted detection) and
 * encrypts+saves the rest.
 *
 * Prerequisites:
 *   APP_ENCRYPTION_KEY must be set in the environment (64-char hex).
 *
 * Safe to re-run — already-encrypted rows are skipped.
 */

import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import * as crypto from 'crypto'

// ── Inline encryption helpers (avoids NestJS DI bootstrap overhead) ──────────

const KEY_ENV = 'APP_ENCRYPTION_KEY'
const PAGE_SIZE = 100

function getKey(): Buffer {
  const hex = process.env[KEY_ENV]
  if (!hex || hex.length !== 64) {
    throw new Error(`${KEY_ENV} must be a 64-character hex string (32 bytes). Generate with:\n  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
  }
  return Buffer.from(hex, 'hex')
}

function isEncrypted(value: string): boolean {
  const parts = value.split(':')
  return parts.length === 3 && parts.every((p) => p.length > 0)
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

// ─────────────────────────────────────────────────────────────────────────────

async function migrateUsers(prisma: PrismaClient, key: Buffer) {
  let processed = 0
  let encrypted = 0
  let skipped = 0
  let cursor: string | undefined = undefined

  console.log('🔐  Migrating users.phone + users.displayName...')

  while (true) {
    const users = await prisma.user.findMany({
      where: { piiEncrypted: false },
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, phone: true, displayName: true },
    })

    if (users.length === 0) break
    cursor = users[users.length - 1].id

    for (const user of users) {
      const updates: Record<string, unknown> = { piiEncrypted: true }

      if (user.phone && !isEncrypted(user.phone) && user.phone !== '[DELETED]') {
        updates.phone = encrypt(user.phone, key)
        updates.phoneHash = hmac(user.phone, key)
      }

      if (user.displayName && !isEncrypted(user.displayName)) {
        updates.displayName = encrypt(user.displayName, key)
      }

      try {
        await prisma.user.update({ where: { id: user.id }, data: updates })
        encrypted++
      } catch (err) {
        console.error(`  ✗ Failed to encrypt user ${user.id}:`, err)
        skipped++
      }

      processed++
    }

    console.log(`  ↳ processed ${processed} users so far (${encrypted} encrypted, ${skipped} errors)`)
  }

  console.log(`✅  Users done — ${encrypted} encrypted, ${skipped} errors, ${processed} total rows visited`)
}

async function migrateCustomerAddresses(prisma: PrismaClient, key: Buffer) {
  let processed = 0
  let encrypted = 0
  let skipped = 0
  let cursor: string | undefined = undefined

  console.log('🔐  Migrating customer_addresses.rawAddress...')

  while (true) {
    const addresses = await prisma.customerAddress.findMany({
      take: PAGE_SIZE,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      where: { rawAddress: { not: null } },
      select: { id: true, rawAddress: true },
    })

    if (addresses.length === 0) break
    cursor = addresses[addresses.length - 1].id

    for (const addr of addresses) {
      if (!addr.rawAddress || isEncrypted(addr.rawAddress)) {
        continue
      }

      try {
        await prisma.customerAddress.update({
          where: { id: addr.id },
          data: { rawAddress: encrypt(addr.rawAddress, key) },
        })
        encrypted++
      } catch (err) {
        console.error(`  ✗ Failed to encrypt address ${addr.id}:`, err)
        skipped++
      }

      processed++
    }

    console.log(`  ↳ processed ${processed} addresses so far`)
  }

  console.log(`✅  Addresses done — ${encrypted} encrypted, ${skipped} errors, ${processed} total rows visited`)
}

async function migrateDrivers(prisma: PrismaClient, key: Buffer) {
  let processed = 0
  let encrypted = 0
  let skipped = 0
  let cursor: string | undefined = undefined

  console.log('🔐  Migrating driver.nationalIdUrl + driver.selfieUrl...')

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

      if (driver.nationalIdUrl && !isEncrypted(driver.nationalIdUrl)) {
        updates.nationalIdUrl = encrypt(driver.nationalIdUrl, key)
      }
      if (driver.selfieUrl && !isEncrypted(driver.selfieUrl)) {
        updates.selfieUrl = encrypt(driver.selfieUrl, key)
      }

      if (Object.keys(updates).length === 0) continue

      try {
        await prisma.driver.update({ where: { id: driver.id }, data: updates })
        encrypted++
      } catch (err) {
        console.error(`  ✗ Failed to encrypt driver ${driver.id}:`, err)
        skipped++
      }

      processed++
    }

    console.log(`  ↳ processed ${processed} drivers so far`)
  }

  console.log(`✅  Drivers done — ${encrypted} encrypted, ${skipped} errors, ${processed} total rows visited`)
}

async function main() {
  const key = getKey()
  const prisma = new PrismaClient()

  try {
    await migrateUsers(prisma, key)
    await migrateCustomerAddresses(prisma, key)
    await migrateDrivers(prisma, key)
    console.log('\n🎉  PII migration complete!')
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
