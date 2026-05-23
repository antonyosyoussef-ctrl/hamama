/**
 * StorageService unit tests — Story 15-3
 *
 * Tests:
 *  - getSignedUrl: correct expiry calculation (minutes → ms)
 *  - generatePresignedWriteUrl: action='write', correct expiry
 *  - Mock mode returns local file:// URLs
 */

import { InternalServerErrorException } from '@nestjs/common'
import { StorageService } from './storage.service'

// ── Mock firebase-admin ────────────────────────────────────────────────────────

const mockGetSignedUrl = jest.fn()
const mockFile = jest.fn(() => ({ getSignedUrl: mockGetSignedUrl }))
const mockBucket = jest.fn(() => ({ file: mockFile }))

jest.mock('firebase-admin', () => ({
  storage: jest.fn(() => ({ bucket: mockBucket })),
  apps: ['fakeApp'],
}))

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeService(): StorageService {
  const svc = new StorageService()
  return svc
}

describe('StorageService — Story 15-3', () => {
  let service: StorageService

  beforeEach(() => {
    jest.clearAllMocks()
    // Ensure we are NOT in mock mode so real GCS path is exercised
    process.env['NODE_ENV'] = 'production'
    delete process.env['LOCAL_AUTH_MODE']
    service = makeService()
  })

  afterEach(() => {
    delete process.env['NODE_ENV']
  })

  // ── getSignedUrl ─────────────────────────────────────────────────────────────

  describe('getSignedUrl', () => {
    it('uses 60-minute default expiry (legacy caller compatibility)', async () => {
      const fakeUrl = 'https://signed.example.com/read'
      mockGetSignedUrl.mockResolvedValue([fakeUrl])

      const result = await service.getSignedUrl('drivers/abc/national-id.jpg')

      expect(result).toBe(fakeUrl)
      const [{ action, expires }] = mockGetSignedUrl.mock.calls[0] as [{ action: string; expires: number }]
      expect(action).toBe('read')
      // expires should be ~60 minutes from now (allow 5s tolerance)
      expect(expires).toBeGreaterThan(Date.now() + 59 * 60 * 1000)
      expect(expires).toBeLessThan(Date.now() + 61 * 60 * 1000)
    })

    it('uses 15-minute expiry when admin calls with 15', async () => {
      mockGetSignedUrl.mockResolvedValue(['https://signed.example.com/admin-read'])

      await service.getSignedUrl('drivers/abc/national-id.jpg', 15)

      const [{ expires }] = mockGetSignedUrl.mock.calls[0] as [{ expires: number }]
      expect(expires).toBeGreaterThan(Date.now() + 14 * 60 * 1000)
      expect(expires).toBeLessThan(Date.now() + 16 * 60 * 1000)
    })

    it('throws InternalServerErrorException on GCS error', async () => {
      mockGetSignedUrl.mockRejectedValue(new Error('GCS unavailable'))

      await expect(service.getSignedUrl('drivers/abc/national-id.jpg')).rejects.toThrow(
        InternalServerErrorException,
      )
    })
  })

  // ── generatePresignedWriteUrl ─────────────────────────────────────────────────

  describe('generatePresignedWriteUrl', () => {
    it('generates write URL with correct action and default 5-min expiry', async () => {
      const fakeWriteUrl = 'https://signed.example.com/write?sig=abc'
      mockGetSignedUrl.mockResolvedValue([fakeWriteUrl])

      const result = await service.generatePresignedWriteUrl('drivers/abc/national-id.jpg')

      expect(result).toBe(fakeWriteUrl)
      const [{ action, expires, contentType }] = mockGetSignedUrl.mock.calls[0] as [
        { action: string; expires: number; contentType: string },
      ]
      expect(action).toBe('write')
      expect(contentType).toBe('image/jpeg')
      // default 300s = 5 min
      expect(expires).toBeGreaterThan(Date.now() + 290_000)
      expect(expires).toBeLessThan(Date.now() + 310_000)
    })

    it('passes custom contentType to GCS', async () => {
      mockGetSignedUrl.mockResolvedValue(['https://signed.example.com/write'])

      await service.generatePresignedWriteUrl('drivers/abc/selfie.png', 300, 'image/png')

      const [{ contentType }] = mockGetSignedUrl.mock.calls[0] as [{ contentType: string }]
      expect(contentType).toBe('image/png')
    })

    it('throws InternalServerErrorException on GCS error', async () => {
      mockGetSignedUrl.mockRejectedValue(new Error('GCS error'))

      await expect(
        service.generatePresignedWriteUrl('drivers/abc/national-id.jpg'),
      ).rejects.toThrow(InternalServerErrorException)
    })
  })

  // ── Local mock mode ───────────────────────────────────────────────────────────

  describe('local mock mode', () => {
    beforeEach(() => {
      process.env['NODE_ENV'] = 'development'
      process.env['LOCAL_AUTH_MODE'] = 'mock'
      // Simulate no Firebase apps initialised
      jest.resetModules()
    })

    afterEach(() => {
      delete process.env['LOCAL_AUTH_MODE']
    })

    it('getSignedUrl returns file:// URL without calling GCS', async () => {
      // Re-mock firebase-admin with apps=[]
      jest.mock('firebase-admin', () => ({
        storage: jest.fn(),
        apps: [],
      }))

      const freshService = makeService()
      // Override private method for test
      jest.spyOn(freshService as any, 'isLocalMockStorageEnabled').mockReturnValue(true)

      const url = await freshService.getSignedUrl('drivers/test/id.jpg')
      expect(url).toMatch(/^file:\/\//)
      expect(mockGetSignedUrl).not.toHaveBeenCalled()
    })

    it('generatePresignedWriteUrl returns file:// URL with write=true', async () => {
      const freshService = makeService()
      jest.spyOn(freshService as any, 'isLocalMockStorageEnabled').mockReturnValue(true)

      const url = await freshService.generatePresignedWriteUrl('drivers/test/id.jpg')
      expect(url).toMatch(/write=true/)
      expect(mockGetSignedUrl).not.toHaveBeenCalled()
    })
  })
})
