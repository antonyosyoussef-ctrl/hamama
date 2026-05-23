/**
 * Unit Tests — CustomersService — Story 7.5: Senior Profile
 *
 * Covers:
 *   AC1 — updateSeniorProfile() saves isSenior flag
 *   AC2 — updateSeniorProfile() stores trusted phone; validation enforced in DTO (Matches)
 *   AC6 — updateSeniorProfile() removes trusted phone when null is passed
 */
import { CustomersService } from '../customers.service'
import { PrismaService } from '../../../prisma/prisma.service'

// ─── Mock Setup ───────────────────────────────────────────────────────────────

const USER_ID = 'user-uuid-001'

const mockUserUpdate = jest.fn()

const mockPrisma = {
  user: { update: mockUserUpdate },
  customerAddress: {
    updateMany: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    delete: jest.fn(),
  },
  order: { findFirst: jest.fn() },
  $transaction: jest.fn((ops: unknown[]) =>
    Promise.all((ops as Promise<unknown>[]).map((op) => op)),
  ),
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('CustomersService — updateSeniorProfile (Story 7.5)', () => {
  let service: CustomersService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new CustomersService(mockPrisma as unknown as PrismaService)
    mockUserUpdate.mockResolvedValue({ id: USER_ID })
  })

  // ─── AC1: Toggle senior flag ──────────────────────────────────────────────

  it('AC1 — saves isSenior=true without trusted phone', async () => {
    const result = await service.updateSeniorProfile(USER_ID, { isSenior: true })

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { isSenior: true },
    })
    expect(result.saved).toBe(true)
    expect(result.isSenior).toBe(true)
    expect(result.trustedContactPhoneMasked).toBeNull()
  })

  it('AC1 — saves isSenior=false and clears masking', async () => {
    const result = await service.updateSeniorProfile(USER_ID, { isSenior: false })

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { isSenior: false },
    })
    expect(result.isSenior).toBe(false)
  })

  // ─── AC2: Trusted phone storage ───────────────────────────────────────────

  it('AC2 — stores trusted phone when provided', async () => {
    const result = await service.updateSeniorProfile(USER_ID, {
      isSenior: true,
      trustedContactPhone: '01012345678',
    })

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { isSenior: true, trustedContactPhone: '01012345678' },
    })
    expect(result.trustedContactPhoneMasked).toBe('010****5678')
  })

  it('AC2 — returns masked phone (first 3 + last 4 digits)', async () => {
    const result = await service.updateSeniorProfile(USER_ID, {
      isSenior: true,
      trustedContactPhone: '01198765432',
    })

    expect(result.trustedContactPhoneMasked).toBe('011****5432')
  })

  // ─── AC6: Remove trusted phone ────────────────────────────────────────────

  it('AC6 — removes trusted phone when null is passed', async () => {
    const result = await service.updateSeniorProfile(USER_ID, {
      isSenior: true,
      trustedContactPhone: null,
    })

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { isSenior: true, trustedContactPhone: null },
    })
    expect(result.trustedContactPhoneMasked).toBeNull()
  })

  it('AC6 — leaves trusted phone unchanged when field is omitted', async () => {
    await service.updateSeniorProfile(USER_ID, { isSenior: true })

    // trustedContactPhone should NOT be in the update data when field is absent
    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: { isSenior: true },
    })
  })
})
