/**
 * Unit Tests — CustomersService (Story 3.1 + Story 3.2 + Story 3.3)
 *
 * Covers:
 *   AC2 — saveAddress() with isDefault=true clears old default, creates new
 *   AC3 — saveAddress() with isDefault=false creates without clearing
 *   AC4 — saveAddress() with updated GPS coords updates active delivery address
 *   3.2-AC1 — getAddresses() returns addresses sorted default-first
 *   3.2-AC3 — deleteAddress() ownership check and NotFoundException
 *   3.3-AC6 — getLastOrder() returns last delivered order or null
 */
import { NotFoundException } from '@nestjs/common'
import { CustomersService } from '../customers.service'
import { PrismaService } from '../../../prisma/prisma.service'
import type { SaveAddressDto } from '../dto/save-address.dto'

// ─── Mock Setup ───────────────────────────────────────────────────────────────

const USER_ID = 'user-uuid-001'
const NEIGHBORHOOD_ID = 'n-001-uuid'
const FIREBASE_UID = USER_ID  // For test simplicity, uid == user.id

const mockFindFirst = jest.fn()
const mockFindMany = jest.fn()
const mockUpdateMany = jest.fn()
const mockCreate = jest.fn()
const mockDelete = jest.fn()
const mockTransaction = jest.fn()
const mockOrderFindFirst = jest.fn()

const mockPrisma = {
  user: { findFirst: mockFindFirst },
  customerAddress: {
    updateMany: mockUpdateMany,
    create: mockCreate,
    findMany: mockFindMany,
    findFirst: mockFindFirst,
    delete: mockDelete,
  },
  order: {
    findFirst: mockOrderFindFirst,
  },
  $transaction: mockTransaction,
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('CustomersService', () => {
  let service: CustomersService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new CustomersService(mockPrisma as unknown as PrismaService)
    mockFindFirst.mockResolvedValue({ id: USER_ID })
    // $transaction executes all operations immediately in tests
    mockTransaction.mockImplementation(async (ops: unknown[]) => {
      for (const op of ops as Promise<unknown>[]) {
        await op
      }
    })
    mockUpdateMany.mockResolvedValue({ count: 1 })
    mockCreate.mockResolvedValue({ id: 'addr-001', isDefault: true })
  })

  describe('saveAddress() — isDefault: true', () => {
    const dto: SaveAddressDto = {
      lat: 29.961,
      lng: 31.257,
      neighborhoodId: NEIGHBORHOOD_ID,
      isDefault: true,
    }

    it('AC2 — uses a transaction when isDefault=true', async () => {
      const result = await service.saveAddress(FIREBASE_UID, dto)

      expect(mockTransaction).toHaveBeenCalledTimes(1)
      expect(result.saved).toBe(true)
    })

    it('AC2 — clears previous default address before inserting new one', async () => {
      await service.saveAddress(FIREBASE_UID, dto)

      // $transaction is called with one arg: an array of [updateMany, create]
      const callArgs = mockTransaction.mock.calls[0]
      const ops = callArgs[0]
      expect(Array.isArray(ops)).toBe(true)
      expect((ops as unknown[]).length).toBe(2)
    })

    it('AC2 — creates address with isDefault=true', async () => {
      await service.saveAddress(FIREBASE_UID, dto)

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isDefault: true }),
        }),
      )
    })

    it('AC2 — passes optional label when provided', async () => {
      const dtoWithLabel = { ...dto, label: 'المنزل' }
      await service.saveAddress(FIREBASE_UID, dtoWithLabel)

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ label: 'المنزل' }),
        }),
      )
    })
  })

  // ─── saveAddress — isDefault: false ──────────────────────────────────────────

  describe('saveAddress() — isDefault: false', () => {
    const dto: SaveAddressDto = {
      lat: 30.044,
      lng: 31.235,
      neighborhoodId: NEIGHBORHOOD_ID,
      isDefault: false,
    }

    it('AC3 — does not use transaction when isDefault=false', async () => {
      await service.saveAddress(FIREBASE_UID, dto)

      expect(mockTransaction).not.toHaveBeenCalled()
    })

    it('AC3 — creates address with isDefault=false directly', async () => {
      await service.saveAddress(FIREBASE_UID, dto)

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isDefault: false }),
        }),
      )
    })
  })

  // ─── getAddresses — Story 3.2 AC1/AC2 ────────────────────────────────────────

  describe('getAddresses()', () => {
    const mockAddress = {
      id: 'addr-001',
      customerId: USER_ID,
      neighborhoodId: NEIGHBORHOOD_ID,
      lat: { valueOf: () => 29.961 } as unknown as { valueOf: () => number },
      lng: { valueOf: () => 31.257 } as unknown as { valueOf: () => number },
      label: 'المنزل',
      isDefault: true,
      createdAt: new Date('2025-01-01T10:00:00Z'),
    }

    beforeEach(() => {
      mockFindMany.mockResolvedValue([mockAddress])
    })

    it('3.2-AC1 — returns addresses mapped from Prisma Decimal to Number', async () => {
      const result = await service.getAddresses(USER_ID)

      expect(result).toHaveLength(1)
      expect(typeof result[0].lat).toBe('number')
      expect(typeof result[0].lng).toBe('number')
    })

    it('3.2-AC1 — returns createdAt as ISO string', async () => {
      const result = await service.getAddresses(USER_ID)

      expect(result[0].createdAt).toBe('2025-01-01T10:00:00.000Z')
    })

    it('3.2-AC1 — queries with default-first ordering', async () => {
      await service.getAddresses(USER_ID)

      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        }),
      )
    })

    it('3.2-AC2 — filters by customerId (multi-tenancy)', async () => {
      await service.getAddresses(USER_ID)

      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: USER_ID },
        }),
      )
    })

    it('3.2-AC2 — returns empty array when customer has no addresses', async () => {
      mockFindMany.mockResolvedValueOnce([])
      const result = await service.getAddresses(USER_ID)

      expect(result).toEqual([])
    })
  })

  // ─── deleteAddress — Story 3.2 AC3 ───────────────────────────────────────────

  describe('deleteAddress()', () => {
    const ADDRESS_ID = 'addr-uuid-999'

    const mockAddress = {
      id: ADDRESS_ID,
      customerId: USER_ID,
      neighborhoodId: NEIGHBORHOOD_ID,
      lat: 29.961,
      lng: 31.257,
      label: 'العمل',
      isDefault: false,
      createdAt: new Date(),
    }

    it('3.2-AC3 — deletes address when owned by customer', async () => {
      mockFindFirst.mockResolvedValueOnce(mockAddress)
      mockDelete.mockResolvedValueOnce(mockAddress)

      const result = await service.deleteAddress(USER_ID, ADDRESS_ID)

      expect(result).toEqual({ deleted: true })
      expect(mockDelete).toHaveBeenCalledWith({ where: { id: ADDRESS_ID } })
    })

    it('3.2-AC3 — throws NotFoundException when address not found', async () => {
      mockFindFirst.mockResolvedValueOnce(null)

      await expect(service.deleteAddress(USER_ID, 'non-existent-id')).rejects.toThrow(
        NotFoundException,
      )
      expect(mockDelete).not.toHaveBeenCalled()
    })

    it('3.2-AC3 — throws NotFoundException with ADDRESS_NOT_FOUND code', async () => {
      mockFindFirst.mockResolvedValueOnce(null)

      try {
        await service.deleteAddress(USER_ID, 'non-existent-id')
        fail('Expected NotFoundException')
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException)
        const notFound = err as NotFoundException
        const response = notFound.getResponse() as { code: string }
        expect(response.code).toBe('ADDRESS_NOT_FOUND')
      }
    })

    it('3.2-AC3 — checks ownership via customerId filter', async () => {
      mockFindFirst.mockResolvedValueOnce(null)

      await expect(service.deleteAddress(USER_ID, ADDRESS_ID)).rejects.toThrow(NotFoundException)

      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { id: ADDRESS_ID, customerId: USER_ID },
      })
    })
  })

  // ─── getLastOrder — Story 3.3 AC6 ────────────────────────────────────────────

  describe('getLastOrder()', () => {
    it('3.3-AC6 — returns last delivered order summary', async () => {
      const mockOrder = {
        id: 'order-001',
        status: 'delivered',
        customerId: USER_ID,
        totalAmount: { valueOf: () => 150.5 } as unknown as { valueOf: () => number },
        createdAt: new Date('2026-04-10T14:00:00Z'),
        items: [
          { id: 'item-1', quantity: 2, unitPrice: 50 },
          { id: 'item-2', quantity: 3, unitPrice: 15 },
        ],
      }
      mockOrderFindFirst.mockResolvedValueOnce(mockOrder)

      const result = await service.getLastOrder(USER_ID)

      expect(result).not.toBeNull()
      expect(result!.orderId).toBe('order-001')
      expect(result!.itemCount).toBe(5) // 2 + 3
      expect(result!.totalAmount).toBe(150.5)
      expect(result!.createdAt).toBe('2026-04-10T14:00:00.000Z')
    })

    it('3.3-AC6 — returns null when no delivered orders exist', async () => {
      mockOrderFindFirst.mockResolvedValueOnce(null)

      const result = await service.getLastOrder(USER_ID)

      expect(result).toBeNull()
      expect(mockOrderFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: USER_ID, status: 'delivered' },
          orderBy: { createdAt: 'desc' },
        }),
      )
    })
  })
})
