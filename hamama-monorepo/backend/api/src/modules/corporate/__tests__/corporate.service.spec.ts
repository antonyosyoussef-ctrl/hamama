/**
 * CorporateService unit tests — Story 12.4: B2B Corporate Catering Accounts
 *
 * Covers:
 *   - Corporate account creation (writeAuditLog called)
 *   - Member invite with phone lookup + role
 *   - Budget cap violation (checkLimits)
 *   - Max line quantity violation (checkLimits)
 *   - Blocked window violation (checkLimits)
 *   - createCorporateOrder re-validates server-side
 *   - Non-member customer gets ForbiddenException
 */

import { CorporateService } from '../corporate.service'
import { CorporateRepository } from '../corporate.repository'
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import type { CreateCorporateOrderDto } from '../dto/create-corporate-order.dto'
import type { CorporateLimits } from '@hamama/shared-types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const baseAccount = {
  id: 'acct-1',
  companyName: 'شركة النور',
  taxRef: null,
  billingRef: null,
  officeAddress: '15 شارع الجمهورية، القاهرة',
  contactPhone: '01012345678',
  defaultNeighborhoodId: 'neigh-1',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  memberCount: 1,
  limitsJson: {
    perOrderBudgetEgp: 5000,
    maxLineQuantity: 50,
    blockedWindows: [],
  } as CorporateLimits,
  members: [],
}

const baseOrderDto: CreateCorporateOrderDto = {
  corporateAccountId: 'acct-1',
  deliveryAddressId: 'addr-1',
  paymentMethod: 'cash_on_delivery',
  deliveryDate: '2025-12-15',
  deliveryWindow: '12:00–14:00',
  participantCount: 10,
  items: [
    { productId: 'prod-1', productName: 'أرز', quantity: 5, unitPrice: 50 },
  ],
}

function makeRepo(overrides: Partial<CorporateRepository> = {}): CorporateRepository {
  return {
    createAccount: jest.fn().mockResolvedValue(baseAccount),
    updateAccount: jest.fn().mockResolvedValue(baseAccount),
    findAllAccounts: jest.fn().mockResolvedValue([baseAccount]),
    findAccountById: jest.fn().mockResolvedValue(baseAccount),
    findUserByPhone: jest.fn().mockResolvedValue({ id: 'user-1', phone: '01012345678', role: 'customer' }),
    inviteMember: jest.fn().mockResolvedValue({
      id: 'mem-1',
      corporateAccountId: 'acct-1',
      customerId: 'user-1',
      role: 'manager',
      status: 'confirmed',
      invitedAt: new Date(),
      acceptedAt: null,
      customer: { phone: '01012345678' },
    }),
    findMemberByCustomer: jest.fn().mockResolvedValue([{ corporateAccount: baseAccount }]),
    findConfirmedMember: jest.fn().mockResolvedValue({
      id: 'mem-1',
      corporateAccountId: 'acct-1',
      customerId: 'user-1',
      role: 'manager',
      status: 'confirmed',
    }),
    createCorporateOrder: jest.fn().mockResolvedValue({ id: 'order-1' }),
    writeAuditLog: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as CorporateRepository
}

// ─── createAccount ────────────────────────────────────────────────────────────

describe('CorporateService.createAccount', () => {
  it('creates account and writes audit log', async () => {
    const repo = makeRepo()
    const svc = new CorporateService(repo)

    const dto = {
      companyName: 'شركة النور',
      officeAddress: '15 شارع الجمهورية',
      contactPhone: '01012345678',
      defaultNeighborhoodId: 'neigh-1',
      limits: {
        perOrderBudgetEgp: 5000,
        maxLineQuantity: 50,
        blockedWindows: [],
      },
    }

    const result = await svc.createAccount(dto, 'admin-uid')

    expect(repo.createAccount).toHaveBeenCalledWith(dto)
    expect(repo.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'corporate_account_created',
        entityId: baseAccount.id,
        performedBy: 'admin-uid',
      }),
    )
    expect(result.companyName).toBe('شركة النور')
  })
})

// ─── inviteMember ────────────────────────────────────────────────────────────

describe('CorporateService.inviteMember', () => {
  it('invites a customer by phone with given role', async () => {
    const repo = makeRepo()
    const svc = new CorporateService(repo)

    const result = await svc.inviteMember('acct-1', { phone: '01012345678', role: 'manager' }, 'admin-uid')

    expect(repo.findUserByPhone).toHaveBeenCalledWith('01012345678')
    expect(repo.inviteMember).toHaveBeenCalledWith('acct-1', 'user-1', 'manager')
    expect(repo.writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'corporate_member_invited' }),
    )
    expect(result.member.role).toBe('manager')
  })

  it('throws BadRequest if phone is not a registered customer', async () => {
    const repo = makeRepo({ findUserByPhone: jest.fn().mockResolvedValue(null) })
    const svc = new CorporateService(repo)

    await expect(svc.inviteMember('acct-1', { phone: '01099999999', role: 'member' }, 'admin-uid'))
      .rejects.toThrow(BadRequestException)
  })

  it('throws NotFoundException if account does not exist', async () => {
    const repo = makeRepo({ findAccountById: jest.fn().mockResolvedValue(null) })
    const svc = new CorporateService(repo)

    await expect(svc.inviteMember('bad-id', { phone: '01012345678', role: 'member' }, 'admin-uid'))
      .rejects.toThrow(NotFoundException)
  })
})

// ─── checkLimits — budget cap ─────────────────────────────────────────────────

describe('CorporateService.checkLimits — budget', () => {
  const svc = new CorporateService(makeRepo())

  it('returns no violations when total is within budget', () => {
    const limits: CorporateLimits = { perOrderBudgetEgp: 5000, maxLineQuantity: 50, blockedWindows: [] }
    // 5 * 50 = 250 + 15 delivery = 265
    const violations = svc.checkLimits(baseOrderDto, limits)
    expect(violations).toHaveLength(0)
  })

  it('returns budget violation when total exceeds cap', () => {
    const limits: CorporateLimits = { perOrderBudgetEgp: 100, maxLineQuantity: 50, blockedWindows: [] }
    // 5 * 50 = 250 + 15 = 265 > 100
    const violations = svc.checkLimits(baseOrderDto, limits)
    const budgetViolation = violations.find((v) => v.rule === 'budget')
    expect(budgetViolation).toBeDefined()
    expect(budgetViolation?.message).toContain('100')
  })
})

// ─── checkLimits — max line quantity ─────────────────────────────────────────

describe('CorporateService.checkLimits — max line quantity', () => {
  const svc = new CorporateService(makeRepo())

  it('returns quantity violation when a line exceeds maxLineQuantity', () => {
    const limits: CorporateLimits = { perOrderBudgetEgp: 50000, maxLineQuantity: 3, blockedWindows: [] }
    const dto: CreateCorporateOrderDto = {
      ...baseOrderDto,
      items: [{ productId: 'prod-1', productName: 'أرز', quantity: 10, unitPrice: 10 }],
    }
    const violations = svc.checkLimits(dto, limits)
    const qtyViolation = violations.find((v) => v.rule === 'quantity')
    expect(qtyViolation).toBeDefined()
    expect(qtyViolation?.ingredientLabelAr).toBe('أرز')
  })

  it('returns no quantity violation when quantity is within limit', () => {
    const limits: CorporateLimits = { perOrderBudgetEgp: 50000, maxLineQuantity: 50, blockedWindows: [] }
    const violations = svc.checkLimits(baseOrderDto, limits)
    expect(violations.filter((v) => v.rule === 'quantity')).toHaveLength(0)
  })
})

// ─── checkLimits — blocked windows ───────────────────────────────────────────

describe('CorporateService.checkLimits — blocked windows', () => {
  const svc = new CorporateService(makeRepo())

  it('returns window violation when delivery falls in a blocked window', () => {
    // 2025-12-15 is a Monday (dayOfWeek = 1)
    const limits: CorporateLimits = {
      perOrderBudgetEgp: 50000,
      maxLineQuantity: 50,
      blockedWindows: [{ label: 'الإثنين صباحًا', dayOfWeek: 1, startHour: 12, endHour: 14 }],
    }
    const dto: CreateCorporateOrderDto = {
      ...baseOrderDto,
      deliveryDate: '2025-12-15', // Monday
      deliveryWindow: '12:00–14:00',
    }
    const violations = svc.checkLimits(dto, limits)
    const windowViolation = violations.find((v) => v.rule === 'window')
    expect(windowViolation).toBeDefined()
  })

  it('returns no window violation when delivery is outside blocked window', () => {
    const limits: CorporateLimits = {
      perOrderBudgetEgp: 50000,
      maxLineQuantity: 50,
      blockedWindows: [{ label: 'الإثنين مساءً', dayOfWeek: 1, startHour: 18, endHour: 22 }],
    }
    const dto: CreateCorporateOrderDto = {
      ...baseOrderDto,
      deliveryDate: '2025-12-15', // Monday
      deliveryWindow: '12:00–14:00', // starts at 12, not in 18-22
    }
    const violations = svc.checkLimits(dto, limits)
    expect(violations.filter((v) => v.rule === 'window')).toHaveLength(0)
  })
})

// ─── createCorporateOrder re-validates server-side ────────────────────────────

describe('CorporateService.createCorporateOrder', () => {
  it('throws BadRequest with violations if limits are exceeded on create', async () => {
    const tightAccount = {
      ...baseAccount,
      limitsJson: {
        perOrderBudgetEgp: 10, // very tight
        maxLineQuantity: 50,
        blockedWindows: [],
      },
    }
    const repo = makeRepo({
      findAccountById: jest.fn().mockResolvedValue(tightAccount),
    })
    const svc = new CorporateService(repo)

    await expect(svc.createCorporateOrder(baseOrderDto, 'user-1', 'neigh-1'))
      .rejects.toThrow(BadRequestException)
  })

  it('creates order successfully when limits pass', async () => {
    const repo = makeRepo()
    const svc = new CorporateService(repo)

    const result = await svc.createCorporateOrder(baseOrderDto, 'user-1', 'neigh-1')

    expect(repo.createCorporateOrder).toHaveBeenCalled()
    expect(result.orderId).toBe('order-1')
    expect(result.receiptUrl).toContain('order-1')
  })
})

// ─── Non-member cannot place order ───────────────────────────────────────────

describe('CorporateService — non-member access control', () => {
  it('throws ForbiddenException when customer has no confirmed membership', async () => {
    const repo = makeRepo({ findConfirmedMember: jest.fn().mockResolvedValue(null) })
    const svc = new CorporateService(repo)

    await expect(svc.validateCorporateOrder(baseOrderDto, 'stranger-uid'))
      .rejects.toThrow(ForbiddenException)
  })
})
