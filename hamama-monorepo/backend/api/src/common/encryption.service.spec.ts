import { Test, TestingModule } from '@nestjs/testing'
import { EncryptionService } from './encryption.service'

/**
 * Story 15-2: EncryptionService unit tests
 *
 * Covers:
 *  - Roundtrip: encrypt → decrypt returns original plaintext
 *  - Different IVs: two encryptions of the same value produce different ciphertext
 *  - Auth tag mismatch: tampered ciphertext throws on decrypt
 *  - HMAC is deterministic: same input always yields same hash
 *  - HMAC normalisation: leading/trailing whitespace and case differences
 *  - isEncrypted: correctly identifies encrypted vs plaintext strings
 *  - Key validation: missing key throws on module init
 */

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

describe('EncryptionService', () => {
  let service: EncryptionService

  beforeEach(async () => {
    process.env['APP_ENCRYPTION_KEY'] = TEST_KEY_HEX

    const module: TestingModule = await Test.createTestingModule({
      providers: [EncryptionService],
    }).compile()

    service = module.get<EncryptionService>(EncryptionService)
    // Trigger onModuleInit manually since NestJS lifecycle hooks aren't called in unit tests
    await service.onModuleInit()
  })

  afterEach(() => {
    delete process.env['APP_ENCRYPTION_KEY']
  })

  describe('encrypt / decrypt roundtrip', () => {
    it('should decrypt to the original plaintext', () => {
      const plaintext = '+201012345678'
      const encrypted = service.encrypt(plaintext)
      expect(service.decrypt(encrypted)).toBe(plaintext)
    })

    it('should handle unicode / Arabic text', () => {
      const plaintext = 'شارع النيل، القاهرة'
      expect(service.decrypt(service.encrypt(plaintext))).toBe(plaintext)
    })

    it('should handle empty string', () => {
      const plaintext = ''
      expect(service.decrypt(service.encrypt(plaintext))).toBe(plaintext)
    })
  })

  describe('IV randomness', () => {
    it('should produce different ciphertext for the same plaintext (different IVs)', () => {
      const plaintext = '+201012345678'
      const enc1 = service.encrypt(plaintext)
      const enc2 = service.encrypt(plaintext)
      expect(enc1).not.toBe(enc2)
    })
  })

  describe('auth tag verification', () => {
    it('should throw when ciphertext is tampered', () => {
      const encrypted = service.encrypt('secret')
      const [iv, tag, ct] = encrypted.split(':')
      // Flip first byte of ciphertext
      const tamperedCt = Buffer.from(ct, 'base64')
      tamperedCt[0] ^= 0xff
      const tampered = `${iv}:${tag}:${tamperedCt.toString('base64')}`
      expect(() => service.decrypt(tampered)).toThrow()
    })

    it('should throw when auth tag is tampered', () => {
      const encrypted = service.encrypt('secret')
      const [iv, tag, ct] = encrypted.split(':')
      const tamperedTag = Buffer.from(tag, 'base64')
      tamperedTag[0] ^= 0xff
      const tampered = `${iv}:${tamperedTag.toString('base64')}:${ct}`
      expect(() => service.decrypt(tampered)).toThrow()
    })
  })

  describe('HMAC', () => {
    it('should be deterministic — same input always gives same hash', () => {
      const value = '+201012345678'
      expect(service.hmac(value)).toBe(service.hmac(value))
    })

    it('should normalise by trimming whitespace', () => {
      expect(service.hmac('  +201012345678  ')).toBe(service.hmac('+201012345678'))
    })

    it('should normalise to lowercase', () => {
      expect(service.hmac('TEST@EMAIL.COM')).toBe(service.hmac('test@email.com'))
    })

    it('should produce different hashes for different inputs', () => {
      expect(service.hmac('+201012345678')).not.toBe(service.hmac('+201012345679'))
    })
  })

  describe('isEncrypted', () => {
    it('should return true for encrypted strings (3-part colon-separated)', () => {
      expect(service.isEncrypted(service.encrypt('hello'))).toBe(true)
    })

    it('should return false for plaintext phone numbers', () => {
      expect(service.isEncrypted('+201012345678')).toBe(false)
    })

    it('should return false for tombstone values', () => {
      expect(service.isEncrypted('[DELETED]')).toBe(false)
    })

    it('should return false for empty string', () => {
      expect(service.isEncrypted('')).toBe(false)
    })
  })

  describe('decrypt passthrough', () => {
    it('should return [DELETED] tombstone as-is', () => {
      expect(service.decrypt('[DELETED]')).toBe('[DELETED]')
    })

    it('should return plaintext as-is (backward compat during migration)', () => {
      expect(service.decrypt('+201012345678')).toBe('+201012345678')
    })
  })

  describe('key validation', () => {
    it('should throw on missing key', async () => {
      delete process.env['APP_ENCRYPTION_KEY']

      const module: TestingModule = await Test.createTestingModule({
        providers: [EncryptionService],
      }).compile()

      const svc = module.get<EncryptionService>(EncryptionService)
      await expect(svc.onModuleInit()).rejects.toThrow(/APP_ENCRYPTION_KEY/)
    })

    it('should throw on key that is too short', async () => {
      process.env['APP_ENCRYPTION_KEY'] = 'tooshort'

      const module: TestingModule = await Test.createTestingModule({
        providers: [EncryptionService],
      }).compile()

      const svc = module.get<EncryptionService>(EncryptionService)
      await expect(svc.onModuleInit()).rejects.toThrow()
    })
  })
})
