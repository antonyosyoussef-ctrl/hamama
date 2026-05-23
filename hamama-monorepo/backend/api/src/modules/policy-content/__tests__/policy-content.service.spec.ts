/**
 * PolicyContentService Unit Tests — Story 15-7
 *
 * Tests cover:
 * - getPublishedPolicy: returns published policy, 404 for draft/nonexistent
 * - createPolicy: validation, draft creation
 * - updatePolicy: cannot update published policy
 * - publishPolicy: archives previous, sets publishedAt; rejects already-published
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, BadRequestException } from '@nestjs/common'
import { PolicyContentService } from '../policy-content.service'
import { PrismaService } from '../../../prisma/prisma.service'

const mockPrisma = {
  policyContent: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  $transaction: jest.fn(),
}

const draftPolicy = {
  id: 'draft-uuid',
  key: 'failed_delivery_policy',
  title: 'سياسة الفشل في التوصيل',
  bodyAr: 'إذا لم يتمكن السائق من التواصل معك خلال 3 دقائق...',
  summaryAr: 'ملخص السياسة',
  version: '1.0',
  publishedAt: null,
  archivedAt: null,
  createdAt: new Date(),
}

const publishedPolicy = {
  ...draftPolicy,
  id: 'published-uuid',
  publishedAt: new Date('2026-01-01'),
}

describe('PolicyContentService', () => {
  let service: PolicyContentService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PolicyContentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile()
    service = module.get(PolicyContentService)
  })

  // ─── getPublishedPolicy ────────────────────────────────────────────────────

  describe('getPublishedPolicy', () => {
    it('returns the published policy when it exists', async () => {
      mockPrisma.policyContent.findFirst.mockResolvedValue(publishedPolicy)
      const result = await service.getPublishedPolicy('failed_delivery_policy')
      expect(result).toBe(publishedPolicy)
      expect(mockPrisma.policyContent.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            key: 'failed_delivery_policy',
            publishedAt: { not: null },
            archivedAt: null,
          }),
        }),
      )
    })

    it('throws NotFoundException when no published policy exists', async () => {
      mockPrisma.policyContent.findFirst.mockResolvedValue(null)
      await expect(service.getPublishedPolicy('failed_delivery_policy')).rejects.toThrow(
        NotFoundException,
      )
    })

    it('draft policies (publishedAt=null) are never returned', async () => {
      // findFirst is called with publishedAt: { not: null } — Prisma filters drafts out
      mockPrisma.policyContent.findFirst.mockResolvedValue(null) // no published policy
      await expect(service.getPublishedPolicy('failed_delivery_policy')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  // ─── createPolicy ─────────────────────────────────────────────────────────

  describe('createPolicy', () => {
    const validDto = {
      key: 'failed_delivery_policy',
      title: 'سياسة الفشل في التوصيل',
      bodyAr: 'نص السياسة الكامل',
      summaryAr: 'ملخص السياسة',
      version: '1.0',
    }

    it('creates a draft policy with publishedAt=null', async () => {
      mockPrisma.policyContent.create.mockResolvedValue(draftPolicy)
      await service.createPolicy(validDto)
      expect(mockPrisma.policyContent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({ publishedAt: expect.anything() }),
        }),
      )
    })

    it('throws BadRequestException when key is empty', async () => {
      await expect(service.createPolicy({ ...validDto, key: '' })).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException when bodyAr is empty', async () => {
      await expect(service.createPolicy({ ...validDto, bodyAr: '' })).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException when summaryAr is empty', async () => {
      await expect(service.createPolicy({ ...validDto, summaryAr: '' })).rejects.toThrow(
        BadRequestException,
      )
    })
  })

  // ─── updatePolicy ─────────────────────────────────────────────────────────

  describe('updatePolicy', () => {
    it('updates a draft policy successfully', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(draftPolicy)
      mockPrisma.policyContent.update.mockResolvedValue({ ...draftPolicy, bodyAr: 'نص جديد' })
      const result = await service.updatePolicy('draft-uuid', { bodyAr: 'نص جديد' })
      expect(result.bodyAr).toBe('نص جديد')
    })

    it('throws NotFoundException for non-existent policy', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(null)
      await expect(service.updatePolicy('nonexistent', {})).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when trying to update a published policy', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(publishedPolicy)
      await expect(service.updatePolicy('published-uuid', { bodyAr: 'تعديل' })).rejects.toThrow(
        BadRequestException,
      )
    })
  })

  // ─── publishPolicy ────────────────────────────────────────────────────────

  describe('publishPolicy', () => {
    it('archives previous published version and publishes the draft', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(draftPolicy)
      mockPrisma.$transaction.mockImplementation(async (ops: unknown[]) => {
        return Promise.all(ops.map((op) => Promise.resolve(op)))
      })
      // Simulate the transaction returning [updateMany result, updated policy]
      const publishedResult = { ...draftPolicy, publishedAt: new Date() }
      mockPrisma.$transaction.mockResolvedValue([{ count: 1 }, publishedResult])

      const result = await service.publishPolicy('draft-uuid')
      expect(result.publishedAt).toBeTruthy()
      expect(mockPrisma.$transaction).toHaveBeenCalled()
    })

    it('throws NotFoundException for non-existent policy', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(null)
      await expect(service.publishPolicy('nonexistent')).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when policy is already published', async () => {
      mockPrisma.policyContent.findUnique.mockResolvedValue(publishedPolicy)
      await expect(service.publishPolicy('published-uuid')).rejects.toThrow(BadRequestException)
    })
  })

  // ─── getPublishedPolicyIdForKey ───────────────────────────────────────────

  describe('getPublishedPolicyIdForKey', () => {
    it('returns the id of the published policy', async () => {
      mockPrisma.policyContent.findFirst.mockResolvedValue({ id: 'published-uuid' })
      const id = await service.getPublishedPolicyIdForKey('failed_delivery_policy')
      expect(id).toBe('published-uuid')
    })

    it('returns null when no published policy exists', async () => {
      mockPrisma.policyContent.findFirst.mockResolvedValue(null)
      const id = await service.getPublishedPolicyIdForKey('failed_delivery_policy')
      expect(id).toBeNull()
    })
  })
})
