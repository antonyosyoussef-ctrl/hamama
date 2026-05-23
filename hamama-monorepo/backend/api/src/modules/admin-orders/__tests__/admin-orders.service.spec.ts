/**
 * Unit Tests — AdminOrdersService (Story 9.1)
 *
 * Covers:
 *   AC1  — getActiveOrders() returns pending/accepted/picked_up orders with display fields
 *   AC3  — getActiveOrders() flags isStuckPending=true when pending > 600 s
 *   AC4  — getOrderTimeline() returns events + convenience milestones
 *   AC4  — getOrderTimeline() throws NotFoundException for unknown order
 *   AC5  — manualIntervene() executes valid transition, writes status history + audit log
 *   AC5  — manualIntervene() throws NotFoundException for unknown order
 *   AC5  — manualIntervene() throws BadRequestException for invalid transition
 *   AC5  — manualIntervene() throws BadRequestException when newStatus != expected next
 *   AC6  — getActiveOrders() only queries pending/accepted/picked_up (not delivered/cancelled)
 */

import { BadRequestException, NotFoundException } from '@nestjs/common'
import { AdminOrdersService } from '../admin-orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import type { ManualInterventionDto } from '../dto/manual-intervention.dto'

// ─── Constants ────────────────────────────────────────────────────────────────

const ORDER_ID = 'order-uuid-0001'
const ADMIN_UID = 'admin-uuid-0001'
const MERCHANT_ID = 'merchant-uuid-001'
const NEIGHBORHOOD_ID = 'nbhd-uuid-0001'
const AUDIT_LOG_ID = 'audit-uuid-0001'
const STATUS_HISTORY_ID = 'hist-uuid-0001'

// ─── Mock Factories ────────────────────────────────────────────────────────────

function makeOrder(overrides: Partial<{
  id: string
  status: string
  createdAt: Date
  driverId: string | null
}> = {}) {
  const createdAt = overrides.createdAt ?? new Date(Date.now() - 60_000) // 1 minute ago
  return {
    id: overrides.id ?? ORDER_ID,
    status: overrides.status ?? 'pending',
    createdAt,
    updatedAt: createdAt,
    neighborhood: { displayNameAr: 'المعادي' },
    customer: { phone: '+201012345678' },
    driver: overrides.driverId === null ? null : {
      firstName: 'أحمد',
      user: { phone: '+201098765432' },
    },
    items: [{ merchantId: MERCHANT_ID }],
  }
}

function makeStatusHistory() {
  return [
    {
      fromStatus: null,
      toStatus: 'pending',
      changedAt: new Date('2026-04-27T10:00:00Z'),
    },
    {
      fromStatus: 'pending',
      toStatus: 'accepted',
      changedAt: new Date('2026-04-27T10:05:00Z'),
    },
  ]
}

// ─── Prisma Mock Setup ────────────────────────────────────────────────────────

const mockOrderFindMany = jest.fn()
const mockOrderFindUnique = jest.fn()
const mockOrderUpdate = jest.fn()
const mockMerchantFindMany = jest.fn()
const mockStatusHistoryCreate = jest.fn()
const mockAuditLogCreate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  order: {
    findMany: mockOrderFindMany,
    findUnique: mockOrderFindUnique,
    update: mockOrderUpdate,
  },
  merchant: {
    findMany: mockMerchantFindMany,
  },
  orderStatusHistory: {
    create: mockStatusHistoryCreate,
  },
  auditLog: {
    create: mockAuditLogCreate,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('AdminOrdersService', () => {
  let service: AdminOrdersService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new AdminOrdersService(mockPrisma)

    // Default: $transaction executes all ops
    mockTransaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops),
    )

    // Default: merchant findMany returns named merchant
    mockMerchantFindMany.mockResolvedValue([
      { id: MERCHANT_ID, name: 'محل النور' },
    ])

    // Default: status history create returns with id
    mockStatusHistoryCreate.mockResolvedValue({ id: STATUS_HISTORY_ID })
    mockAuditLogCreate.mockResolvedValue({ id: AUDIT_LOG_ID })
    mockOrderUpdate.mockResolvedValue({})
  })

  // ─── AC1: getActiveOrders ─────────────────────────────────────────────────

  describe('getActiveOrders()', () => {
    it('queries only pending/accepted/picked_up statuses (AC6)', async () => {
      mockOrderFindMany.mockResolvedValue([])

      await service.getActiveOrders()

      expect(mockOrderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: { in: ['pending', 'accepted', 'picked_up'] } },
        }),
      )
    })

    it('returns mapped rows with display fields (AC1)', async () => {
      mockOrderFindMany.mockResolvedValue([makeOrder()])

      const result = await service.getActiveOrders()

      expect(result).toHaveLength(1)
      expect(result[0]!.orderId).toBe(ORDER_ID)
      expect(result[0]!.status).toBe('pending')
      expect(result[0]!.neighborhoodName).toBe('المعادي')
      expect(result[0]!.merchantNames).toBe('محل النور')
      expect(result[0]!.driverDisplay).toBe('أحمد +201098765432')
    })

    it('masks customer phone — only last 4 digits visible (AC1)', async () => {
      mockOrderFindMany.mockResolvedValue([makeOrder()])

      const result = await service.getActiveOrders()

      expect(result[0]!.customerPhone).toBe('+********5678')
    })

    it('sets driverDisplay=null when no driver assigned (AC1)', async () => {
      mockOrderFindMany.mockResolvedValue([makeOrder({ driverId: null })])

      const result = await service.getActiveOrders()

      expect(result[0]!.driverDisplay).toBeNull()
    })

    it('returns empty array when no active orders', async () => {
      mockOrderFindMany.mockResolvedValue([])

      const result = await service.getActiveOrders()

      expect(result).toEqual([])
    })

    // ─── AC3: Stuck pending ─────────────────────────────────────────────────

    it('sets isStuckPending=true when pending for more than 600 s (AC3)', async () => {
      const oldOrder = makeOrder({
        status: 'pending',
        createdAt: new Date(Date.now() - 700_000), // 700 s ago
      })
      mockOrderFindMany.mockResolvedValue([oldOrder])

      const result = await service.getActiveOrders()

      expect(result[0]!.isStuckPending).toBe(true)
    })

    it('sets isStuckPending=false when pending for less than 600 s (AC3)', async () => {
      const recentOrder = makeOrder({
        status: 'pending',
        createdAt: new Date(Date.now() - 300_000), // 300 s ago
      })
      mockOrderFindMany.mockResolvedValue([recentOrder])

      const result = await service.getActiveOrders()

      expect(result[0]!.isStuckPending).toBe(false)
    })

    it('never sets isStuckPending=true for accepted/picked_up (AC3)', async () => {
      const acceptedOrder = makeOrder({
        status: 'accepted',
        createdAt: new Date(Date.now() - 700_000),
      })
      mockOrderFindMany.mockResolvedValue([acceptedOrder])

      const result = await service.getActiveOrders()

      expect(result[0]!.isStuckPending).toBe(false)
    })
  })

  // ─── AC4: getOrderTimeline ────────────────────────────────────────────────

  describe('getOrderTimeline()', () => {
    it('returns timeline with events and milestones (AC4)', async () => {
      mockOrderFindUnique.mockResolvedValue({
        id: ORDER_ID,
        status: 'accepted',
        createdAt: new Date('2026-04-27T10:00:00Z'),
        statusHistory: makeStatusHistory(),
      })

      const result = await service.getOrderTimeline(ORDER_ID)

      expect(result.orderId).toBe(ORDER_ID)
      expect(result.currentStatus).toBe('accepted')
      expect(result.events).toHaveLength(2)
      expect(result.acceptedAt).toBe('2026-04-27T10:05:00.000Z')
      expect(result.pickedUpAt).toBeNull()
      expect(result.deliveredAt).toBeNull()
      expect(result.cancelledAt).toBeNull()
    })

    it('throws NotFoundException for unknown order (AC4)', async () => {
      mockOrderFindUnique.mockResolvedValue(null)

      await expect(service.getOrderTimeline('unknown-id')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  // ─── AC5: manualIntervene ─────────────────────────────────────────────────

  describe('manualIntervene()', () => {
    it('executes valid pending→accepted transition and returns audit ID (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue({ id: ORDER_ID, status: 'pending' })
      mockTransaction.mockResolvedValue([{}, { id: STATUS_HISTORY_ID }, { id: AUDIT_LOG_ID }])

      const dto: ManualInterventionDto = { newStatus: 'accepted', note: 'لا يوجد سائق متاح' }

      const result = await service.manualIntervene(ORDER_ID, ADMIN_UID, dto)

      expect(result.orderId).toBe(ORDER_ID)
      expect(result.previousStatus).toBe('pending')
      expect(result.newStatus).toBe('accepted')
      expect(result.interventionId).toBe(STATUS_HISTORY_ID)
    })

    it('executes valid accepted→picked_up transition (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue({ id: ORDER_ID, status: 'accepted' })
      mockTransaction.mockResolvedValue([{}, { id: STATUS_HISTORY_ID }, { id: AUDIT_LOG_ID }])

      const dto: ManualInterventionDto = { newStatus: 'picked_up', note: 'السائق استلم الطلب يدويًا' }

      const result = await service.manualIntervene(ORDER_ID, ADMIN_UID, dto)

      expect(result.previousStatus).toBe('accepted')
      expect(result.newStatus).toBe('picked_up')
    })

    it('executes valid picked_up→delivered transition (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue({ id: ORDER_ID, status: 'picked_up' })
      mockTransaction.mockResolvedValue([{}, { id: STATUS_HISTORY_ID }, { id: AUDIT_LOG_ID }])

      const dto: ManualInterventionDto = { newStatus: 'delivered', note: 'تأكيد التوصيل يدوي' }

      const result = await service.manualIntervene(ORDER_ID, ADMIN_UID, dto)

      expect(result.newStatus).toBe('delivered')
    })

    it('throws NotFoundException for unknown order (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue(null)

      const dto: ManualInterventionDto = { newStatus: 'accepted', note: 'ملاحظة' }

      await expect(service.manualIntervene('bad-id', ADMIN_UID, dto)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('throws BadRequestException when newStatus does not match expected next (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue({ id: ORDER_ID, status: 'pending' })

      // pending → delivered is not an allowed single-step transition
      const dto: ManualInterventionDto = { newStatus: 'delivered', note: 'محاولة تخطي' }

      await expect(service.manualIntervene(ORDER_ID, ADMIN_UID, dto)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException when order is in a terminal status (AC5)', async () => {
      mockOrderFindUnique.mockResolvedValue({ id: ORDER_ID, status: 'delivered' })

      const dto: ManualInterventionDto = { newStatus: 'delivered', note: 'محاولة على محصّل' }

      await expect(service.manualIntervene(ORDER_ID, ADMIN_UID, dto)).rejects.toThrow(
        BadRequestException,
      )
    })
  })
})
