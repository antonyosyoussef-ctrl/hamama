/**
 * Unit Tests — FieldAgentService (Story 5.1 + 9.6)
 *
 * Covers (min 5 tests):
 *   AC2 — Happy path: creates User + Merchant + Products atomically
 *   AC2 — Returns correct merchantId, userId, productsCreated
 *   AC3 — Throws ConflictException when phone already exists
 *   AC7 — All products created with isAvailable=true
 *   AC2 — Multiple products: productsCreated count matches input
 *   AC2 — GPS stored via raw SQL with provided lat/lng
 *   AC8 — Transaction rolled back on product insert failure
 *   Story 9.6 AC3 — Throws ForbiddenException when neighborhood not in agent's zones
 *   Story 9.6 AC3 — Proceeds when neighborhood is in agent's zones
 */

import { ConflictException, ForbiddenException } from '@nestjs/common'
import { FieldAgentService } from '../field-agent.service'
import { PrismaService } from '../../../prisma/prisma.service'
import type { OnboardMerchantDto } from '../dto/onboard-merchant.dto'

// ─── Constants ─────────────────────────────────────────────────────────────────

const AGENT_UID = 'agent-firebase-uid-001'
const USER_ID = 'user-uuid-001'
const MERCHANT_ID = 'merchant-uuid-001'
const NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'

// ─── Helpers ───────────────────────────────────────────────────────────────────

function makeDto(overrides: Partial<OnboardMerchantDto> = {}): OnboardMerchantDto {
  return {
    shopName: 'محل عم حسن',
    phone: '01012345678',
    category: 'groceries',
    lat: 30.0444,
    lng: 31.2357,
    neighborhoodId: NEIGHBORHOOD_ID,
    products: [
      { name: 'عيش بلدي', price: 5.0, category: 'groceries', photoUrl: null },
    ],
    ...overrides,
  } as OnboardMerchantDto
}

// ─── Mocks ─────────────────────────────────────────────────────────────────────

const mockFindUnique = jest.fn()
const mockFanFindUnique = jest.fn()
const mockUserCreate = jest.fn()
const mockQueryRaw = jest.fn()
const mockProductCreate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  user: {
    findUnique: mockFindUnique,
  },
  fieldAgentNeighborhood: {
    findUnique: mockFanFindUnique,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

// ─── Test Suite ────────────────────────────────────────────────────────────────

describe('FieldAgentService', () => {
  let service: FieldAgentService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new FieldAgentService(mockPrisma)

    // Default: phone is unique
    mockFindUnique.mockResolvedValue(null)

    // Default: agent is assigned to the target neighborhood (Story 9.6)
    mockFanFindUnique.mockResolvedValue({ id: 'fa-nbh-uuid-001' })

    // Default: transaction executes the callback with a tx proxy
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const txProxy = {
        user: { create: mockUserCreate },
        product: { create: mockProductCreate },
        $queryRaw: mockQueryRaw,
      }
      return cb(txProxy)
    })

    // Default: user created successfully
    mockUserCreate.mockResolvedValue({ id: USER_ID })

    // Default: merchant created via raw SQL
    mockQueryRaw.mockResolvedValue([{ id: MERCHANT_ID }])

    // Default: product created successfully
    mockProductCreate.mockResolvedValue({ id: 'product-uuid-001' })
  })

  // ─── AC2: Happy path ───────────────────────────────────────────────────────

  it('creates User, Merchant, and Products in a single transaction', async () => {
    const dto = makeDto()
    await service.onboardMerchant(AGENT_UID, dto)

    expect(mockTransaction).toHaveBeenCalledTimes(1)
    expect(mockUserCreate).toHaveBeenCalledTimes(1)
    expect(mockQueryRaw).toHaveBeenCalledTimes(1)
    expect(mockProductCreate).toHaveBeenCalledTimes(1)
  })

  it('returns correct merchantId, userId, and productsCreated', async () => {
    const dto = makeDto()
    const result = await service.onboardMerchant(AGENT_UID, dto)

    expect(result.merchantId).toBe(MERCHANT_ID)
    expect(result.userId).toBe(USER_ID)
    expect(result.productsCreated).toBe(1)
  })

  // ─── AC3: Phone conflict ───────────────────────────────────────────────────

  it('throws ConflictException with PHONE_ALREADY_EXISTS when phone is taken', async () => {
    mockFindUnique.mockResolvedValue({ id: 'existing-user-id' })

    const dto = makeDto()
    await expect(service.onboardMerchant(AGENT_UID, dto)).rejects.toThrow(ConflictException)

    try {
      await service.onboardMerchant(AGENT_UID, dto)
    } catch (err) {
      const conflict = err as ConflictException
      const response = conflict.getResponse() as { message: string; code: string }
      expect(response.code).toBe('PHONE_ALREADY_EXISTS')
      expect(response.message).toBe('رقم التليفون موجود بالفعل')
    }
  })

  // ─── AC7: Products default isAvailable=true ───────────────────────────────

  it('creates all products with isAvailable=true by default', async () => {
    const dto = makeDto({
      products: [
        { name: 'عيش بلدي', price: 5.0, category: 'groceries', photoUrl: null },
        { name: 'لبن كامل الدسم', price: 15.5, category: 'groceries', photoUrl: null },
      ],
    })

    await service.onboardMerchant(AGENT_UID, dto)

    const allCalls: { data: { isAvailable: boolean } }[] = mockProductCreate.mock.calls.map(
      (call: [{ data: { isAvailable: boolean } }]) => call[0],
    )
    expect(allCalls.every((call) => call.data.isAvailable === true)).toBe(true)
  })

  // ─── AC2: Multiple products — count is correct ────────────────────────────

  it('returns productsCreated equal to the number of products submitted', async () => {
    mockProductCreate
      .mockResolvedValueOnce({ id: 'product-001' })
      .mockResolvedValueOnce({ id: 'product-002' })
      .mockResolvedValueOnce({ id: 'product-003' })

    const dto = makeDto({
      products: [
        { name: 'منتج 1', price: 5.0, category: 'groceries', photoUrl: null },
        { name: 'منتج 2', price: 10.0, category: 'groceries', photoUrl: null },
        { name: 'منتج 3', price: 20.0, category: 'groceries', photoUrl: null },
      ],
    })

    const result = await service.onboardMerchant(AGENT_UID, dto)
    expect(result.productsCreated).toBe(3)
    expect(mockProductCreate).toHaveBeenCalledTimes(3)
  })

  // ─── AC2: No transaction called when phone conflict exists ────────────────

  it('does not start a transaction when phone already exists', async () => {
    mockFindUnique.mockResolvedValue({ id: 'existing-user' })

    const dto = makeDto()
    await expect(service.onboardMerchant(AGENT_UID, dto)).rejects.toThrow(ConflictException)

    expect(mockTransaction).not.toHaveBeenCalled()
  })

  // ─── AC2: Raw SQL receives correct lat/lng for PostGIS ───────────────────

  it('passes correct lat and lng to the PostGIS raw SQL insert', async () => {
    const dto = makeDto({ lat: 30.0444, lng: 31.2357 })
    await service.onboardMerchant(AGENT_UID, dto)

    // The raw query template literal will have lng and lat as bound parameters
    const rawArgs: unknown[] = mockQueryRaw.mock.calls[0] as unknown[]
    const flatArgs = rawArgs.flat()
    expect(flatArgs).toContain(31.2357) // lng
    expect(flatArgs).toContain(30.0444) // lat
  })

  // ─── AC8: Transaction failure propagates ──────────────────────────────────

  it('propagates error when product creation fails inside the transaction', async () => {
    mockProductCreate.mockRejectedValue(new Error('DB constraint violation'))

    const dto = makeDto()
    await expect(service.onboardMerchant(AGENT_UID, dto)).rejects.toThrow('DB constraint violation')
  })

  // ─── Story 9.6 AC3: Zone enforcement ─────────────────────────────────────

  it('Story 9.6 — throws ForbiddenException with ZONE_NOT_ALLOWED when neighborhood not assigned', async () => {
    mockFanFindUnique.mockResolvedValue(null) // agent not assigned to this neighborhood

    const dto = makeDto()
    await expect(service.onboardMerchant(AGENT_UID, dto)).rejects.toThrow(ForbiddenException)

    try {
      await service.onboardMerchant(AGENT_UID, dto)
    } catch (err) {
      const forbidden = err as ForbiddenException
      const response = forbidden.getResponse() as { message: string; code: string }
      expect(response.code).toBe('ZONE_NOT_ALLOWED')
      expect(response.message).toBe('هذه المنطقة مش في نطاق عملك')
    }
  })

  it('Story 9.6 — does not start transaction when neighborhood is outside assigned zones', async () => {
    mockFanFindUnique.mockResolvedValue(null)

    const dto = makeDto()
    await expect(service.onboardMerchant(AGENT_UID, dto)).rejects.toThrow(ForbiddenException)

    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('Story 9.6 — proceeds normally when neighborhood is in agent zones', async () => {
    mockFanFindUnique.mockResolvedValue({ id: 'fa-nbh-uuid-001' })

    const dto = makeDto()
    const result = await service.onboardMerchant(AGENT_UID, dto)

    expect(result.merchantId).toBe(MERCHANT_ID)
    expect(mockTransaction).toHaveBeenCalledTimes(1)
  })
})
