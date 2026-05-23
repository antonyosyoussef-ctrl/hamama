import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')
import * as path from 'path'
import * as fs from 'fs'
import * as os from 'os'

/**
 * E2E Tests — Story 2.3: Driver Identity Verification Upload
 *
 * All external dependencies are mocked:
 *   - StorageService: mock that returns predefined paths
 *   - PrismaService: in-memory driver record
 *   - firebase-admin: mock that validates bearer tokens with role claims
 *
 * Covers:
 *   AC1 — POST /api/v1/driver/me/verification (multipart: nationalId + selfie)
 *           - both images uploaded to private storage
 *   AC1 — Missing nationalId → 400 Arabic error
 *   AC1 — Missing selfie → 400 Arabic error
 *   AC1 — Wrong MIME type (non-image) → 400 Arabic error
 *   AC2 — Driver DB record updated: nationalIdUrl, selfieUrl, isVerified=false
 *   AC2 — Returns { data: { submitted: true } } on success
 *   AC3 — No Auth header → 401 (unauthorized)
 *   AC3 — Non-driver role (customer) → 403 (forbidden)
 *   Edge — Driver not found in DB → 400 Arabic error
 *   Edge — StorageService upload failure → 500 Arabic error
 */

// ─── Mock storage — must be before module imports ─────────────────────────────

const mockUploadFile = jest.fn()
const mockGetSignedUrl = jest.fn()

jest.mock('../src/modules/storage/storage.service', () => ({
  StorageService: jest.fn().mockImplementation(() => ({
    uploadFile: mockUploadFile,
    getSignedUrl: mockGetSignedUrl,
  })),
}))

// ─── Mock firebase-admin ──────────────────────────────────────────────────────

const DRIVER_TOKEN = 'valid-driver-bearer-token'
const CUSTOMER_TOKEN = 'valid-customer-bearer-token'
const INVALID_TOKEN = 'bad-token-xyz'

const DRIVER_UID = 'driver-user-uuid-001'
const CUSTOMER_UID = 'customer-user-uuid-002'

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === DRIVER_TOKEN) {
        return { uid: DRIVER_UID, role: 'driver', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      if (token === CUSTOMER_TOKEN) {
        return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
  }),
  apps: [{}], // Simulate initialized app
  storage: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { DriverController } from '../src/modules/driver/driver.controller'
import { DriverService } from '../src/modules/driver/driver.service'
import { StorageService } from '../src/modules/storage/storage.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'

// ─── Prisma mock ──────────────────────────────────────────────────────────────

const DRIVER_RECORD_ID = 'driver-record-uuid-001'
const NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'

const mockDriverFindUnique = jest.fn()
const mockDriverUpdate = jest.fn()

const mockPrismaService = {
  driver: {
    findUnique: mockDriverFindUnique,
    update: mockDriverUpdate,
  },
}

// ─── FirebaseService mock ─────────────────────────────────────────────────────

const mockFirebaseService = {
  verifyIdToken: jest.fn(async (token: string) => {
    if (token === DRIVER_TOKEN) {
      return { uid: DRIVER_UID, role: 'driver', neighborhoodId: NEIGHBORHOOD_ID }
    }
    if (token === CUSTOMER_TOKEN) {
      return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: NEIGHBORHOOD_ID }
    }
    throw new Error('Firebase: ID token has expired.')
  }),
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Create a small temp JPEG file for upload tests */
function createTempJpeg(name: string): string {
  const dir = os.tmpdir()
  const filePath = path.join(dir, name)
  // Minimal valid JPEG header (SOI + APP0 marker)
  const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
  fs.writeFileSync(filePath, jpegHeader)
  return filePath
}

/** Create a small temp PNG file for MIME test */
function createTempPng(name: string): string {
  const dir = os.tmpdir()
  const filePath = path.join(dir, name)
  // Minimal PNG header signature
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  fs.writeFileSync(filePath, pngHeader)
  return filePath
}

/** Create a temp PDF file (non-image) for MIME rejection test */
function createTempPdf(name: string): string {
  const dir = os.tmpdir()
  const filePath = path.join(dir, name)
  fs.writeFileSync(filePath, Buffer.from('%PDF-1.4 fake content'))
  return filePath
}

let nationalIdJpeg: string
let selfieJpeg: string
let selfiePng: string
let fakePdf: string

// ─── Setup ───────────────────────────────────────────────────────────────────

describe('Story 2.3 — Driver Identity Verification Upload (E2E)', () => {
  let app: INestApplication

  beforeAll(async () => {
    // Create temp image files for upload tests
    nationalIdJpeg = createTempJpeg('national-id-test.jpg')
    selfieJpeg = createTempJpeg('selfie-test.jpg')
    selfiePng = createTempPng('selfie-test.png')
    fakePdf = createTempPdf('bad-file.pdf')

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [DriverController],
      providers: [
        DriverService,
        { provide: StorageService, useValue: { uploadFile: mockUploadFile, getSignedUrl: mockGetSignedUrl } },
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.useGlobalInterceptors(new TransformInterceptor())
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
    // Cleanup temp files
    for (const f of [nationalIdJpeg, selfieJpeg, selfiePng, fakePdf]) {
      if (fs.existsSync(f)) fs.unlinkSync(f)
    }
  })

  beforeEach(() => {
    jest.clearAllMocks()

    // Default mock implementations
    mockUploadFile.mockResolvedValue(`drivers/${DRIVER_UID}/national-id.jpg`)
    mockDriverFindUnique.mockResolvedValue({
      id: DRIVER_RECORD_ID,
      userId: DRIVER_UID,
      isVerified: false,
      nationalIdUrl: null,
      selfieUrl: null,
      neighborhoodId: NEIGHBORHOOD_ID,
    })
    mockDriverUpdate.mockResolvedValue({
      id: DRIVER_RECORD_ID,
      userId: DRIVER_UID,
      isVerified: false,
      nationalIdUrl: `drivers/${DRIVER_UID}/national-id.jpg`,
      selfieUrl: `drivers/${DRIVER_UID}/selfie.jpg`,
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC1 + AC2: Happy Path — Both files uploaded
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — Happy Path', () => {
    it('AC1+AC2 — uploads both JPEG images and returns { data: { submitted: true } }', async () => {
      // uploadFile is called twice: once for nationalId, once for selfie
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({ data: { submitted: true } })
        })
    })

    it('AC2 — StorageService.uploadFile is called twice (nationalId then selfie)', async () => {
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.OK)

      expect(mockUploadFile).toHaveBeenCalledTimes(2)
      // First call: nationalId
      expect(mockUploadFile).toHaveBeenNthCalledWith(
        1,
        expect.any(Buffer),
        'image/jpeg',
        `drivers/${DRIVER_UID}/national-id.jpg`,
      )
      // Second call: selfie
      expect(mockUploadFile).toHaveBeenNthCalledWith(
        2,
        expect.any(Buffer),
        'image/jpeg',
        `drivers/${DRIVER_UID}/selfie.jpg`,
      )
    })

    it('AC2 — Driver DB record updated with storage paths and isVerified=false', async () => {
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.OK)

      expect(mockDriverUpdate).toHaveBeenCalledWith({
        where: { id: DRIVER_RECORD_ID },
        data: {
          nationalIdUrl: `drivers/${DRIVER_UID}/national-id.jpg`,
          selfieUrl: `drivers/${DRIVER_UID}/selfie.jpg`,
          isVerified: false,
        },
      })
    })

    it('AC1 — PNG selfie (image/png) is also accepted alongside JPEG nationalId', async () => {
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfiePng, { contentType: 'image/png' })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({ data: { submitted: true } })
        })
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC3: Authorization Checks (DriverGuard)
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — Authorization', () => {
    it('AC3 — returns 401 when no Authorization header provided', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.UNAUTHORIZED)
        .expect((res) => {
          expect(res.body.message).toBeDefined()
          expect(res.body.code).toBe('INVALID_TOKEN')
        })
    })

    it('AC3 — returns 401 when invalid Firebase token provided', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.UNAUTHORIZED)
        .expect((res) => {
          expect(res.body.code).toBe('INVALID_TOKEN')
        })
    })

    it('AC3 — returns 403 when valid token but role is customer (not driver)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.FORBIDDEN)
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC1: Missing File Validation
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — Missing Files', () => {
    it('AC1 — returns 400 with Arabic message when nationalId is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        // nationalId omitted
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          expect(res.body.message).toMatch(/بطاقة الهوية/)
          expect(res.body.code).toBe('NATIONAL_ID_REQUIRED')
        })
    })

    it('AC1 — returns 400 with Arabic message when selfie is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        // selfie omitted
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          expect(res.body.message).toMatch(/سيلفي/)
          expect(res.body.code).toBe('SELFIE_REQUIRED')
        })
    })

    it('AC1 — returns 400 when no files provided at all', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .set('Content-Type', 'multipart/form-data')
        .expect(HttpStatus.BAD_REQUEST)
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC1: MIME Type Validation (fileFilter)
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — MIME Type Validation', () => {
    it('AC1 — returns 400 when nationalId is a PDF (not an image)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', fakePdf, { contentType: 'application/pdf' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('AC1 — returns 400 when selfie is a PDF (not an image)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', fakePdf, { contentType: 'application/pdf' })
        .expect(HttpStatus.BAD_REQUEST)
    })
  })

  // ══════════════════════════════════════════════════════════
  // Edge Cases
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — Edge Cases', () => {
    it('Edge — returns 400 with Arabic message when Driver record not found in DB', async () => {
      mockDriverFindUnique.mockResolvedValue(null) // No driver record for this user

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          expect(res.body.message).toMatch(/السائق/)
          expect(res.body.code).toBe('DRIVER_NOT_FOUND')
        })
    })

    it('Edge — returns 500 with Arabic message when StorageService.uploadFile throws', async () => {
      mockUploadFile.mockRejectedValue(
        Object.assign(new Error('Storage upload failed'), {
          response: { message: 'فشل رفع الملف — حاول مرة أخرى', code: 'STORAGE_UPLOAD_FAILED' },
          status: 500,
        }),
      )

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.INTERNAL_SERVER_ERROR)
    })

    it('Edge — Storage path format includes userId for predictable idempotent uploads', async () => {
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.OK)

      // Storage paths must include userId to scope files per driver (NFR-02.3)
      const firstCall = mockUploadFile.mock.calls[0]
      const secondCall = mockUploadFile.mock.calls[1]
      expect(firstCall[2]).toContain(DRIVER_UID) // path contains userId
      expect(secondCall[2]).toContain(DRIVER_UID) // path contains userId
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC2: Confirm isVerified remains false after upload
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/driver/me/verification — isVerified constraint', () => {
    it('AC2 — isVerified is always set to false (never true) in the DB update', async () => {
      mockUploadFile
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/national-id.jpg`)
        .mockResolvedValueOnce(`drivers/${DRIVER_UID}/selfie.jpg`)

      await request(app.getHttpServer())
        .post('/api/v1/driver/me/verification')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .attach('nationalId', nationalIdJpeg, { contentType: 'image/jpeg' })
        .attach('selfie', selfieJpeg, { contentType: 'image/jpeg' })
        .expect(HttpStatus.OK)

      // AC2: "their account is_verified is set to false pending admin review"
      expect(mockDriverUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isVerified: false }),
        }),
      )
    })
  })
})
