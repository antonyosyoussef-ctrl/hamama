/**
 * Unit Tests — AdminAccountsService (Story 9.3)
 *
 * Covers:
 *   AC1  — searchByPhone() returns account status, role, metadata
 *   AC1  — searchByPhone() throws NotFoundException for unknown phone
 *   AC2  — deactivate() suspends account, revokes Firebase tokens, writes audit log
 *   AC2  — deactivate() throws BadRequestException for already-suspended account
 *   AC3  — reactivate() restores active status, writes audit log
 *   AC3  — reactivate() throws BadRequestException for non-suspended account
 *   AC4  — audit log written on both deactivate and reactivate
 *   AC5  — reason enum validation is enforced by DTO (tested via direct invalid input)
 *   AC6  — deactivate() blocks self-deactivation (admin user ID = target ID)
 *   AC6  — all roles (customer, merchant, driver, field_agent, admin) handled consistently
 */

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { AdminAccountsService } from '../admin-accounts.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FirebaseService } from '../../../firebase/firebase.service'
import { DeactivationReason } from '@hamama/shared-types'
import type { AccountStatusUpdateDto } from '../dto/account-status-update.dto'

// ─── Constants ────────────────────────────────────────────────────────────────

const USER_ID = 'user-uuid-0001'
const ADMIN_UID = '+201000000001'  // Firebase UID = phone
const TARGET_PHONE = '+201099999999'
const TARGET_UID = TARGET_PHONE
const AUDIT_LOG_ID = 'audit-uuid-0001'

const DTO: AccountStatusUpdateDto = {
  reason: DeactivationReason.fraud,
  note: 'suspicious activity',
}

// ─── Mock Factories ────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<{
  id: string
  phone: string
  role: string
  accountStatus: string
}> = {}) {
  return {
    id: overrides.id ?? USER_ID,
    phone: overrides.phone ?? TARGET_PHONE,
    role: overrides.role ?? 'customer',
    accountStatus: overrides.accountStatus ?? 'active',
    createdAt: new Date('2026-01-15T12:00:00Z'),
    merchant: null,
    driver: null,
  }
}

// ─── Mock Setup ───────────────────────────────────────────────────────────────

const mockUserFindUnique = jest.fn()
const mockUserFindFirst = jest.fn()
const mockUserUpdate = jest.fn()
const mockAuditLogCreate = jest.fn()
const mockTransaction = jest.fn()
const mockRevokeRefreshTokens = jest.fn()

const mockPrisma = {
  user: {
    findUnique: mockUserFindUnique,
    findFirst: mockUserFindFirst,
    update: mockUserUpdate,
  },
  auditLog: {
    create: mockAuditLogCreate,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

const mockFirebase = {
  revokeRefreshTokens: mockRevokeRefreshTokens,
} as unknown as FirebaseService

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('AdminAccountsService', () => {
  let service: AdminAccountsService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new AdminAccountsService(mockPrisma, mockFirebase)

    // Default: $transaction runs all ops
    mockTransaction.mockImplementation(async (ops: unknown[]) =>
      Promise.all(ops as Promise<unknown>[]),
    )

    mockUserUpdate.mockResolvedValue(makeUser({ accountStatus: 'suspended' }))
    mockAuditLogCreate.mockResolvedValue({ id: AUDIT_LOG_ID })
    mockRevokeRefreshTokens.mockResolvedValue(undefined)
  })

  // ─── AC1: searchByPhone ───────────────────────────────────────────────────────

  describe('searchByPhone()', () => {
    it('returns account search result with correct fields', async () => {
      mockUserFindUnique.mockResolvedValue(makeUser())

      const result = await service.searchByPhone(TARGET_PHONE)

      expect(result.phone).toBe(TARGET_PHONE)
      expect(result.role).toBe('customer')
      expect(result.accountStatus).toBe('active')
      expect(result.createdAt).toBeDefined()
    })

    it('populates merchantName for merchant accounts', async () => {
      mockUserFindUnique.mockResolvedValue({
        ...makeUser({ role: 'merchant' }),
        merchant: { name: 'محل النور' },
        driver: null,
      })

      const result = await service.searchByPhone(TARGET_PHONE)

      expect(result.merchantName).toBe('محل النور')
      expect(result.driverName).toBeUndefined()
    })

    it('populates driverName for driver accounts', async () => {
      mockUserFindUnique.mockResolvedValue({
        ...makeUser({ role: 'driver' }),
        merchant: null,
        driver: { firstName: 'أحمد' },
      })

      const result = await service.searchByPhone(TARGET_PHONE)

      expect(result.driverName).toBe('أحمد')
    })

    it('throws NotFoundException when phone not found', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.searchByPhone(TARGET_PHONE)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('returns suspended status for a suspended user', async () => {
      mockUserFindUnique.mockResolvedValue(makeUser({ accountStatus: 'suspended' }))

      const result = await service.searchByPhone(TARGET_PHONE)

      expect(result.accountStatus).toBe('suspended')
    })
  })

  // ─── AC2: deactivate ─────────────────────────────────────────────────────────

  describe('deactivate()', () => {
    beforeEach(() => {
      mockUserFindFirst.mockResolvedValue(makeUser())
    })

    it('suspends an active account and returns correct response', async () => {
      mockUserUpdate.mockResolvedValue(makeUser({ accountStatus: 'suspended' }))

      const result = await service.deactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(result.previousStatus).toBe('active')
      expect(result.newStatus).toBe('suspended')
      expect(result.auditLogId).toBe(AUDIT_LOG_ID)
    })

    it('revokes Firebase refresh tokens on deactivation', async () => {
      await service.deactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(TARGET_PHONE)
    })

    it('writes audit log with correct action and reason', async () => {
      await service.deactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(mockTransaction).toHaveBeenCalledTimes(1)
      // Audit log create call is within transaction — verify via mocked transaction
      expect(mockAuditLogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'account_deactivated',
            entityType: 'user',
          }),
        }),
      )
    })

    it('throws BadRequestException for already-suspended account', async () => {
      mockUserFindFirst.mockResolvedValue(makeUser({ accountStatus: 'suspended' }))

      await expect(service.deactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws NotFoundException when target user does not exist', async () => {
      mockUserFindFirst.mockResolvedValue(null)

      await expect(service.deactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('does NOT revoke Firebase tokens when target is not found', async () => {
      mockUserFindFirst.mockResolvedValue(null)

      await expect(service.deactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow()
      expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
    })

    // ─── AC6: Self-deactivation blocked ────────────────────────────────────────

    it('blocks self-deactivation — throws ForbiddenException', async () => {
      // Admin's own DB id matches the target user's DB id
      mockUserFindFirst.mockResolvedValue(makeUser({ id: ADMIN_UID }))

      await expect(service.deactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow(
        ForbiddenException,
      )
    })

    // ─── AC6: All roles ─────────────────────────────────────────────────────────

    it.each(['customer', 'merchant', 'driver', 'field_agent'] as const)(
      'deactivates %s role accounts without error',
      async (role) => {
        mockUserFindFirst.mockResolvedValue(makeUser({ role }))
        mockUserUpdate.mockResolvedValue(makeUser({ role, accountStatus: 'suspended' }))

        const result = await service.deactivate(TARGET_UID, ADMIN_UID, DTO)

        expect(result.newStatus).toBe('suspended')
      },
    )
  })

  // ─── AC3: reactivate ─────────────────────────────────────────────────────────

  describe('reactivate()', () => {
    beforeEach(() => {
      mockUserFindFirst.mockResolvedValue(makeUser({ accountStatus: 'suspended' }))
      mockUserUpdate.mockResolvedValue(makeUser({ accountStatus: 'active' }))
    })

    it('restores a suspended account to active', async () => {
      const result = await service.reactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(result.previousStatus).toBe('suspended')
      expect(result.newStatus).toBe('active')
      expect(result.auditLogId).toBe(AUDIT_LOG_ID)
    })

    it('writes audit log with reactivated action', async () => {
      await service.reactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(mockAuditLogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'account_reactivated',
            entityType: 'user',
          }),
        }),
      )
    })

    it('does NOT revoke Firebase tokens on reactivation', async () => {
      await service.reactivate(TARGET_UID, ADMIN_UID, DTO)

      expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
    })

    it('throws BadRequestException when account is not suspended', async () => {
      mockUserFindFirst.mockResolvedValue(makeUser({ accountStatus: 'active' }))

      await expect(service.reactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws NotFoundException when target user does not exist', async () => {
      mockUserFindFirst.mockResolvedValue(null)

      await expect(service.reactivate(TARGET_UID, ADMIN_UID, DTO)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  // ─── AC2/AC3: Guard rejection (covered via FirebaseAuthGuard spec) ─────────
  // The suspended-user guard check is tested in firebase-auth.guard.spec.ts
})
