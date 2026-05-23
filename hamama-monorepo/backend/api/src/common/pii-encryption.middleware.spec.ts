/**
 * Story 15-2: PII middleware unit tests
 *
 * Tests registerPiiMiddleware() via a mock Prisma client. Verifies:
 *  - create stores encrypted value (phone not plaintext in DB write)
 *  - findUnique returns decrypted value
 *  - phoneHash is maintained on phone write
 *  - non-PII models are skipped
 *  - tombstone [DELETED] is not re-encrypted and phoneHash is cleared
 */

import { registerPiiMiddleware } from './pii-encryption.middleware'
import { EncryptionService } from './encryption.service'

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

// ── Minimal mock EncryptionService ────────────────────────────────────────────

function makeMockEncryption(): EncryptionService {
  const enc = new EncryptionService()
  // Directly set the internal key (bypass NestJS DI and lifecycle)
  ;(enc as any).key = Buffer.from(TEST_KEY_HEX, 'hex')
  ;(enc as any).hmacKey = Buffer.from(TEST_KEY_HEX, 'hex')
  return enc
}

// ── Mock Prisma `$use` ────────────────────────────────────────────────────────

type MiddlewareFn = (params: any, next: (params: any) => Promise<unknown>) => Promise<unknown>

function buildMockPrisma(dbFn: (params: any) => unknown) {
  let registeredMiddleware: MiddlewareFn | null = null

  const prisma = {
    $use(middleware: MiddlewareFn) {
      registeredMiddleware = middleware
    },
    async runAction(params: any): Promise<unknown> {
      if (!registeredMiddleware) throw new Error('No middleware registered')
      return registeredMiddleware(params, async (p: any) => dbFn(p))
    },
  }

  return prisma
}

// ─────────────────────────────────────────────────────────────────────────────

describe('registerPiiMiddleware', () => {
  let enc: EncryptionService

  beforeEach(() => {
    process.env['APP_ENCRYPTION_KEY'] = TEST_KEY_HEX
    enc = makeMockEncryption()
  })

  afterEach(() => {
    delete process.env['APP_ENCRYPTION_KEY']
  })

  describe('write path (create)', () => {
    it('should encrypt phone on User create', async () => {
      let capturedData: any = null

      const mock = buildMockPrisma((params) => {
        capturedData = params.args.data
        return { id: '1', ...params.args.data }
      })

      registerPiiMiddleware(mock, enc)

      const phone = '+201012345678'
      await mock.runAction({
        model: 'User',
        action: 'create',
        args: { data: { phone, role: 'customer' } },
      })

      expect(capturedData.phone).not.toBe(phone)
      expect(enc.isEncrypted(capturedData.phone)).toBe(true)
    })

    it('should auto-set phoneHash on User.phone write', async () => {
      let capturedData: any = null

      const mock = buildMockPrisma((params) => {
        capturedData = params.args.data
        return { id: '1', ...params.args.data }
      })

      registerPiiMiddleware(mock, enc)

      const phone = '+201012345678'
      await mock.runAction({
        model: 'User',
        action: 'create',
        args: { data: { phone, role: 'customer' } },
      })

      expect(capturedData.phoneHash).toBe(enc.hmac(phone))
    })

    it('should not encrypt fields on non-PII models', async () => {
      let capturedData: any = null

      const mock = buildMockPrisma((params) => {
        capturedData = params.args.data
        return params.args.data
      })

      registerPiiMiddleware(mock, enc)

      const name = 'Test Restaurant'
      await mock.runAction({
        model: 'Merchant',
        action: 'create',
        args: { data: { name } },
      })

      expect(capturedData.name).toBe(name)
    })
  })

  describe('read path (findUnique)', () => {
    it('should decrypt phone on findUnique result', async () => {
      const phone = '+201012345678'
      const encrypted = enc.encrypt(phone)

      const mock = buildMockPrisma(() => ({ id: '1', phone: encrypted, role: 'customer' }))
      registerPiiMiddleware(mock, enc)

      const result = (await mock.runAction({
        model: 'User',
        action: 'findUnique',
        args: { where: { phoneHash: enc.hmac(phone) } },
      })) as any

      expect(result.phone).toBe(phone)
    })

    it('should return null result unchanged', async () => {
      const mock = buildMockPrisma(() => null)
      registerPiiMiddleware(mock, enc)

      const result = await mock.runAction({
        model: 'User',
        action: 'findUnique',
        args: { where: { id: 'nonexistent' } },
      })

      expect(result).toBeNull()
    })
  })

  describe('tombstone handling', () => {
    it('should NOT encrypt [DELETED] tombstone', async () => {
      let capturedData: any = null

      const mock = buildMockPrisma((params) => {
        capturedData = params.args.data
        return { id: '1', ...params.args.data }
      })

      registerPiiMiddleware(mock, enc)

      await mock.runAction({
        model: 'User',
        action: 'update',
        args: { where: { id: '1' }, data: { phone: '[DELETED]', phoneHash: null } },
      })

      expect(capturedData.phone).toBe('[DELETED]')
      expect(capturedData.phoneHash).toBeNull()
    })
  })

  describe('Driver fields', () => {
    it('should encrypt nationalIdObjectKey on Driver create', async () => {
      let capturedData: any = null

      const mock = buildMockPrisma((params) => {
        capturedData = params.args.data
        return { id: '1', ...params.args.data }
      })

      registerPiiMiddleware(mock, enc)

      const url = 'drivers/abc123/national-id.jpg'
      await mock.runAction({
        model: 'Driver',
        action: 'create',
        args: { data: { nationalIdObjectKey: url, selfieObjectKey: null } },
      })

      expect(enc.isEncrypted(capturedData.nationalIdObjectKey)).toBe(true)
      expect(capturedData.selfieObjectKey).toBeNull()
    })
  })
})
