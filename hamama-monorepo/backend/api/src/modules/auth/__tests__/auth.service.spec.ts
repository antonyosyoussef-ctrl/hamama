/**
 * Unit Tests — AuthService (Story 2.5 + Story 2.6)
 *
 * Story 2.5 — logout():
 *   AC2 — revokes Firebase refresh tokens for the given uid
 *   AC2 — returns { loggedOut: true } on success
 *   AC2 — throws InternalServerErrorException if Firebase revocation fails
 *
 * Story 2.6 — recordConsent():
 *   AC1 — updates consentVersion='v1' and consentGivenAt for existing user
 *   AC1 — returns { recorded: true } on success
 *   AC1 — throws NotFoundException if user does not exist
 *
 * Story 2.6 — requestDeletion():
 *   AC2 — revokes Firebase tokens, creates DataDeletionRequest + AuditLog in transaction
 *   AC3 — enqueues BullMQ job with 72-hour delay
 *   AC2 — continues (non-fatal) if Firebase revocation fails
 *   AC2 — throws NotFoundException if user does not exist
 */
import { InternalServerErrorException, NotFoundException } from '@nestjs/common'
import { AuthService } from '../auth.service'

// ─── Mocks ──────────────────────────────────────────────────────────────────

const mockRevokeRefreshTokens = jest.fn()

jest.mock('firebase-admin', () => ({
  auth: () => ({
    createCustomToken: jest.fn(),
    revokeRefreshTokens: mockRevokeRefreshTokens,
  }),
}))

const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  incr: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
}

const mockSms = {
  sendOtp: jest.fn(),
}

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  merchant: { create: jest.fn() },
  driver: { create: jest.fn() },
  dataDeletionRequest: { create: jest.fn(), findFirst: jest.fn().mockResolvedValue(null) },
  auditLog: { create: jest.fn() },
  $transaction: jest.fn(),
}

const mockDeletionQueue = {
  add: jest.fn(),
}

const mockReferralService = {
  getCheckoutDiscount: jest.fn(),
  applyReferral: jest.fn(),
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('AuthService.logout', () => {
  let service: AuthService
  let savedLocalAuthMode: string | undefined

  beforeEach(() => {
    // Prevent LOCAL_AUTH_MODE=mock from skipping Firebase revocation in tests
    savedLocalAuthMode = process.env['LOCAL_AUTH_MODE']
    delete process.env['LOCAL_AUTH_MODE']
    jest.clearAllMocks()
    service = new AuthService(
      mockRedis as never,
      mockSms as never,
      mockPrisma as never,
      mockReferralService as never,
      mockDeletionQueue as never,
    )
  })

  afterEach(() => {
    process.env['LOCAL_AUTH_MODE'] = savedLocalAuthMode
  })

  it('should revoke Firebase refresh tokens and return { loggedOut: true }', async () => {
    mockRevokeRefreshTokens.mockResolvedValueOnce(undefined)

    const result = await service.logout('user-uid-001')

    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('user-uid-001')
    expect(result).toEqual({ loggedOut: true })
  })

  it('should throw InternalServerErrorException if Firebase revocation fails', async () => {
    mockRevokeRefreshTokens.mockRejectedValueOnce(new Error('Firebase connection error'))

    const rejection = service.logout('user-uid-002')

    await expect(rejection).rejects.toThrow(InternalServerErrorException)
    await expect(rejection).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LOGOUT_FAILED' }),
    })
  })

  it('should call revokeRefreshTokens with the exact uid provided', async () => {
    mockRevokeRefreshTokens.mockResolvedValueOnce(undefined)
    const uid = 'specific-user-uid-xyz'

    await service.logout(uid)

    expect(mockRevokeRefreshTokens).toHaveBeenCalledTimes(1)
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(uid)
  })
})

// ─── Story 2.6 — recordConsent ────────────────────────────────────────────────

describe('AuthService.recordConsent', () => {
  let service: AuthService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new AuthService(
      mockRedis as never,
      mockSms as never,
      mockPrisma as never,
      mockReferralService as never,
      mockDeletionQueue as never,
    )
  })

  it('should update consentVersion and consentGivenAt for an existing user', async () => {
    const uid = 'user-consent-001'
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: uid, phone: '+201001234567' })
    mockPrisma.user.update.mockResolvedValueOnce({ id: uid, consentVersion: 'v1' })

    const result = await service.recordConsent(uid)

    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({ where: { id: uid } })
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: uid },
      data: expect.objectContaining({
        consentVersion: 'v1',
        consentGivenAt: expect.any(Date),
      }),
    })
    expect(result).toEqual({ recorded: true })
  })

  it('should throw NotFoundException if user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null)

    await expect(service.recordConsent('non-existent-uid')).rejects.toThrow(NotFoundException)
    await expect(service.recordConsent('non-existent-uid')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'USER_NOT_FOUND' }),
    })
  })
})

// ─── Story 2.6 — requestDeletion ──────────────────────────────────────────────

describe('AuthService.requestDeletion', () => {
  let service: AuthService
  let savedLocalAuthMode: string | undefined
  let savedLocalDisableQueues: string | undefined

  const mockUser = { id: 'user-delete-001', phone: '+201001234567' }
  const mockDeletionRecord = { id: 'deletion-req-abc', userId: mockUser.id }

  beforeEach(() => {
    jest.clearAllMocks()
    // Clear env vars that would skip Firebase/queue in real env
    savedLocalAuthMode = process.env['LOCAL_AUTH_MODE']
    savedLocalDisableQueues = process.env['LOCAL_DISABLE_QUEUES']
    delete process.env['LOCAL_AUTH_MODE']
    delete process.env['LOCAL_DISABLE_QUEUES']
    service = new AuthService(
      mockRedis as never,
      mockSms as never,
      mockPrisma as never,
      mockReferralService as never,
      mockDeletionQueue as never,
    )
    // $transaction returns [deletionRequest, auditLog]
    mockPrisma.$transaction.mockResolvedValue([mockDeletionRecord, {}])
    mockDeletionQueue.add.mockResolvedValue({ id: 'job-001' })
  })

  afterEach(() => {
    if (savedLocalAuthMode !== undefined) process.env['LOCAL_AUTH_MODE'] = savedLocalAuthMode
    else delete process.env['LOCAL_AUTH_MODE']
    if (savedLocalDisableQueues !== undefined) process.env['LOCAL_DISABLE_QUEUES'] = savedLocalDisableQueues
    else delete process.env['LOCAL_DISABLE_QUEUES']
  })

  it('should revoke Firebase tokens, create DB records, and enqueue a 72-hour deletion job', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
    mockRevokeRefreshTokens.mockResolvedValueOnce(undefined)

    const result = await service.requestDeletion(mockUser.id)

    // Firebase revocation
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(mockUser.id)

    // Prisma transaction
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1)

    // BullMQ job with 72-hour delay
    expect(mockDeletionQueue.add).toHaveBeenCalledWith(
      'anonymise-user-pii',
      { userId: mockUser.id, requestId: mockDeletionRecord.id },
      expect.objectContaining({ delay: 72 * 60 * 60 * 1000 }),
    )

    expect(result).toEqual({ requested: true })
  })

  it('should continue (non-fatal) if Firebase revocation fails, still enqueue deletion job', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
    mockRevokeRefreshTokens.mockRejectedValueOnce(new Error('Firebase offline'))

    const result = await service.requestDeletion(mockUser.id)

    // Job still enqueued despite Firebase failure
    expect(mockDeletionQueue.add).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ requested: true })
  })

  it('should throw NotFoundException if user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null)

    await expect(service.requestDeletion('ghost-uid')).rejects.toThrow(NotFoundException)
    expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
    expect(mockDeletionQueue.add).not.toHaveBeenCalled()
  })
})
