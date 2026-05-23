/**
 * Unit Tests — PrivacyDeletionProcessor (Story 2.6)
 *
 * Covers:
 *   AC3 — Processes deletion job: anonymises phone, clears fcmToken, sets deletedAt
 *   AC3 — Marks DataDeletionRequest as 'completed', writes AuditLog entry
 *   AC3 — Skips processing if request status is not 'pending' (idempotency)
 *   AC3 — Marks request as 'failed' and re-throws on unexpected error (BullMQ retry)
 */
import { PrivacyDeletionProcessor } from '../privacy-deletion.processor'
import type { Job } from 'bullmq'

// ─── Mocks ──────────────────────────────────────────────────────────────────

const mockPrisma = {
  dataDeletionRequest: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  user: {
    update: jest.fn(),
  },
  auditLog: {
    create: jest.fn(),
  },
  $transaction: jest.fn(),
}

function makeJob(data: { userId: string; requestId: string }): Job {
  return { data } as unknown as Job
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('PrivacyDeletionProcessor.process', () => {
  let processor: PrivacyDeletionProcessor

  beforeEach(() => {
    jest.clearAllMocks()
    processor = new PrivacyDeletionProcessor(mockPrisma as never)
    mockPrisma.$transaction.mockResolvedValue([{}, {}, {}])
  })

  it('should anonymise PII and mark deletion request as completed', async () => {
    const userId = 'user-del-001'
    const requestId = 'req-001'

    mockPrisma.dataDeletionRequest.findUnique.mockResolvedValueOnce({
      id: requestId,
      userId,
      status: 'pending',
    })

    await processor.process(makeJob({ userId, requestId }))

    // Looks up the deletion request
    expect(mockPrisma.dataDeletionRequest.findUnique).toHaveBeenCalledWith({
      where: { id: requestId },
    })

    // Runs a single atomic transaction
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1)

    // Transaction includes user anonymisation, request update, and audit log
    const transactionArgs = mockPrisma.$transaction.mock.calls[0][0] as unknown[]
    expect(transactionArgs).toHaveLength(3)
  })

  it('should call user.update with anonymised phone, null fcmToken, and deletedAt', async () => {
    const userId = 'user-del-002'
    const requestId = 'req-002'

    mockPrisma.dataDeletionRequest.findUnique.mockResolvedValueOnce({
      id: requestId,
      userId,
      status: 'pending',
    })

    // Capture what's passed to $transaction
    let capturedCalls: unknown[] = []
    mockPrisma.$transaction.mockImplementationOnce((calls: unknown[]) => {
      capturedCalls = calls
      return Promise.resolve([{}, {}, {}])
    })

    // user.update returns a Prisma Promise-like when called; mock it
    mockPrisma.user.update.mockReturnValue(Promise.resolve({}))
    mockPrisma.dataDeletionRequest.update.mockReturnValue(Promise.resolve({}))
    mockPrisma.auditLog.create.mockReturnValue(Promise.resolve({}))

    await processor.process(makeJob({ userId, requestId }))

    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: expect.objectContaining({
        phone: `DELETED_${userId}`,
        fcmToken: null,
        deletedAt: expect.any(Date),
      }),
    })

    expect(mockPrisma.dataDeletionRequest.update).toHaveBeenCalledWith({
      where: { id: requestId },
      data: expect.objectContaining({
        status: 'completed',
        processedAt: expect.any(Date),
      }),
    })

    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'privacy_deletion_completed',
        entityType: 'user',
        entityId: userId,
      }),
    })
  })

  it('should skip processing if deletion request status is not pending (idempotency)', async () => {
    mockPrisma.dataDeletionRequest.findUnique.mockResolvedValueOnce({
      id: 'req-003',
      userId: 'user-del-003',
      status: 'completed',
    })

    await processor.process(makeJob({ userId: 'user-del-003', requestId: 'req-003' }))

    // No transaction should be run
    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it('should skip processing if deletion request is not found', async () => {
    mockPrisma.dataDeletionRequest.findUnique.mockResolvedValueOnce(null)

    await processor.process(makeJob({ userId: 'user-del-004', requestId: 'req-404' }))

    expect(mockPrisma.$transaction).not.toHaveBeenCalled()
  })

  it('should mark request as failed and re-throw on unexpected error', async () => {
    const userId = 'user-del-005'
    const requestId = 'req-005'
    const error = new Error('Database connection lost')

    mockPrisma.dataDeletionRequest.findUnique.mockResolvedValueOnce({
      id: requestId,
      userId,
      status: 'pending',
    })
    mockPrisma.$transaction.mockRejectedValueOnce(error)
    mockPrisma.dataDeletionRequest.update.mockResolvedValue({})

    await expect(processor.process(makeJob({ userId, requestId }))).rejects.toThrow(
      'Database connection lost',
    )

    // Marks request as failed so admin can investigate
    expect(mockPrisma.dataDeletionRequest.update).toHaveBeenCalledWith({
      where: { id: requestId },
      data: { status: 'failed' },
    })
  })
})
