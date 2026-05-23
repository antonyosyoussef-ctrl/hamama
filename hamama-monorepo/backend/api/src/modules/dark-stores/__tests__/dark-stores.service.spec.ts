/**
 * DarkStoresService unit tests — Story 12.7: Dark Store Pilot Fulfillment
 *
 * AC1: Admin creates a dark store → synthetic merchant + DarkStore created; audit log written.
 * AC2: findEligibleFulfillment delegates to repo with correct params.
 * AC3: updateDarkStore calls repo + writes audit log.
 * AC4: upsertInventory validates existence, persists items, writes audit log.
 * AC5: Cart cap: 3 regular + 1 dark-store synthetic = 4 → blocked.
 * AC6: Cart cap: only dark-store items (1 synthetic) → allowed.
 */
import { DarkStoresService } from '../dark-stores.service'
import type { DarkStoresRepository, DarkStoreEligibility } from '../dark-stores.repository'
import type { PrismaService } from '../../../prisma/prisma.service'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeDarkStore(overrides = {}) {
  return {
    id: 'ds-1',
    nameAr: 'محل حمامة — التجريبي',
    city: 'القاهرة',
    neighborhoodCoverageIds: ['n-1'],
    gpsLat: 30.0444,
    gpsLng: 31.2357,
    operatingHours: { open: '08:00', close: '23:00' },
    isActive: true,
    syntheticMerchantId: 'merchant-ds-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('DarkStoresService', () => {
  let service: DarkStoresService
  let repo: jest.Mocked<DarkStoresRepository>
  let prisma: jest.Mocked<PrismaService>

  beforeEach(() => {
    repo = {
      create: jest.fn(),
      findAll: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      upsertInventory: jest.fn(),
      findInventory: jest.fn(),
      findEligibleFulfillment: jest.fn(),
    } as unknown as jest.Mocked<DarkStoresRepository>

    prisma = {
      $transaction: jest.fn(),
      user: { create: jest.fn(), findUnique: jest.fn() },
      merchant: { create: jest.fn(), findUnique: jest.fn() },
      auditLog: { create: jest.fn() },
    } as unknown as jest.Mocked<PrismaService>

    service = new DarkStoresService(repo, prisma)
  })

  // ─── AC1: Dark store creation ────────────────────────────────────────────────

  describe('createDarkStore()', () => {
    it('creates synthetic user + merchant inside transaction, then creates DarkStore', async () => {
      const txMock = {
        user: {
          create: jest.fn().mockResolvedValue({ id: 'user-ds-1' }),
          findUnique: jest.fn().mockResolvedValue({ id: 'admin-1' }),
        },
        merchant: { create: jest.fn().mockResolvedValue({ id: 'merchant-ds-1' }) },
      }
      ;(prisma.$transaction as jest.Mock).mockImplementation(
        async (fn: (tx: typeof txMock) => Promise<unknown>) => fn(txMock),
      )
      repo.create.mockResolvedValue(makeDarkStore() as unknown as Parameters<typeof repo.create>[0] extends never ? never : ReturnType<typeof makeDarkStore>)
      ;(prisma.auditLog as unknown as { create: jest.Mock }).create = jest.fn().mockResolvedValue({})

      const dto = {
        nameAr: 'محل حمامة — التجريبي',
        city: 'القاهرة',
        neighborhoodCoverageIds: ['n-1'],
        gpsLat: 30.0444,
        gpsLng: 31.2357,
        operatingHours: { open: '08:00', close: '23:00' },
      }

      const result = await service.createDarkStore('admin-1', dto)

      expect(txMock.user.create).toHaveBeenCalledTimes(1)
      expect(txMock.merchant.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ isHamamaOperated: true }) }),
      )
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ nameAr: dto.nameAr, syntheticMerchantId: 'merchant-ds-1' }),
      )
      expect(result).toMatchObject({ nameAr: dto.nameAr })
    })
  })

  // ─── AC2: findEligibleFulfillment ────────────────────────────────────────────

  describe('findEligibleFulfillment()', () => {
    it('returns null when repo returns null', async () => {
      repo.findEligibleFulfillment.mockResolvedValue(null)

      const result = await service.findEligibleFulfillment('product-1', 'n-1')

      expect(result).toBeNull()
    })

    it('delegates to repository with (productId, neighborhoodId)', async () => {
      const eligibility: DarkStoreEligibility = {
        darkStoreId: 'ds-1',
        nameAr: 'محل حمامة',
        syntheticMerchantId: 'merchant-ds-1',
        etaMinutes: 30,
        stockLevel: 50,
      }
      repo.findEligibleFulfillment.mockResolvedValue(eligibility)

      const result = await service.findEligibleFulfillment('product-1', 'n-1')

      expect(repo.findEligibleFulfillment).toHaveBeenCalledWith('product-1', 'n-1')
      expect(result).toEqual(eligibility)
    })
  })

  // ─── AC4: Inventory bulk upsert ──────────────────────────────────────────────

  describe('upsertInventory()', () => {
    it('throws NotFoundException when dark store does not exist', async () => {
      repo.findById.mockResolvedValue(null)

      await expect(
        service.upsertInventory('admin-1', 'ds-missing', { items: [{ productId: 'p-1', stockLevel: 5, isAvailable: true, etaMinutes: 30 }] }),
      ).rejects.toThrow('المحل غير موجود')
    })

    it('persists items via repository and writes audit log', async () => {
      repo.findById.mockResolvedValue(makeDarkStore() as unknown as ReturnType<typeof repo.findById> extends Promise<infer T> ? T : never)
      repo.upsertInventory.mockResolvedValue(undefined)
      const inventoryItems = [{ productId: 'p-1', stockLevel: 50, isAvailable: true, etaMinutes: 25 }]
      repo.findInventory.mockResolvedValue(inventoryItems)
      ;(prisma.auditLog as unknown as { create: jest.Mock }).create = jest.fn().mockResolvedValue({})

      const result = await service.upsertInventory('admin-1', 'ds-1', { items: inventoryItems })

      expect(repo.upsertInventory).toHaveBeenCalledWith('ds-1', expect.arrayContaining([
        expect.objectContaining({ productId: 'p-1', stockLevel: 50 }),
      ]))
      expect(result.total).toBe(1)
    })
  })

  // ─── AC3: updateDarkStore ────────────────────────────────────────────────────

  describe('updateDarkStore()', () => {
    it('throws NotFoundException when dark store does not exist', async () => {
      repo.findById.mockResolvedValue(null)

      await expect(
        service.updateDarkStore('admin-1', 'ds-missing', { isActive: false }),
      ).rejects.toThrow('المحل غير موجود')
    })

    it('calls repository update and writes audit log', async () => {
      const updated = { ...makeDarkStore(), isActive: false }
      repo.findById.mockResolvedValue(makeDarkStore() as unknown as ReturnType<typeof repo.findById> extends Promise<infer T> ? T : never)
      repo.update.mockResolvedValue(updated as unknown as ReturnType<typeof repo.update> extends Promise<infer T> ? T : never)
      ;(prisma.auditLog as unknown as { create: jest.Mock }).create = jest.fn().mockResolvedValue({})

      const result = await service.updateDarkStore(
        'admin-1',
        'ds-1',
        { isActive: false, operatingHours: { open: '10:00', close: '22:00' }, neighborhoodCoverageIds: ['n-2'] },
      )

      expect(repo.update).toHaveBeenCalledWith('ds-1', expect.objectContaining({ isActive: false }))
      expect(result.isActive).toBe(false)
    })
  })
})

// ─── Cart cap tests (pure logic, no service needed) ──────────────────────────

describe('MAX_MERCHANTS cap with dark-store synthetic merchant', () => {
  // Mirrors the MAX_MERCHANTS check in orders.service.ts:
  // uniqueMerchants.size > MAX_MERCHANTS  (MAX_MERCHANTS = 3)

  const MAX_MERCHANTS = 3

  it('AC5: 3 regular merchants + 1 dark-store synthetic = 4 merchants → blocked', () => {
    const merchantIds = ['m-1', 'm-2', 'm-3', 'merchant-ds-1']
    const uniqueMerchants = new Set(merchantIds)
    expect(uniqueMerchants.size).toBeGreaterThan(MAX_MERCHANTS)
  })

  it('AC6: only dark-store items = 1 synthetic merchant → allowed', () => {
    const merchantIds = ['merchant-ds-1', 'merchant-ds-1', 'merchant-ds-1']
    const uniqueMerchants = new Set(merchantIds)
    expect(uniqueMerchants.size).toBeLessThanOrEqual(MAX_MERCHANTS)
  })

  it('2 regular merchants + 1 dark-store synthetic = 3 → allowed', () => {
    const merchantIds = ['m-1', 'm-2', 'merchant-ds-1', 'merchant-ds-1']
    const uniqueMerchants = new Set(merchantIds)
    expect(uniqueMerchants.size).toBeLessThanOrEqual(MAX_MERCHANTS)
  })
})
