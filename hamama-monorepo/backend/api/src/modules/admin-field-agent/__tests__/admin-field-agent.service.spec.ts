/**
 * Unit Tests — AdminFieldAgentService (Story 9.6)
 *
 * Covers:
 *   AC1 — listFieldAgents: returns all field agents with their zone IDs
 *   AC1 — getAgentZones: returns full neighborhood details for agent
 *   AC1 — getAgentZones: throws 404 for unknown agent
 *   AC2 — updateAgentZones: atomically replaces zones and returns new IDs
 *   AC5 — updateAgentZones: writes audit log with previous and new IDs
 *   AC4 — getNeighborhoodCoverage: returns summary with counts and agents
 *   AC4 — getNeighborhoodCoverage: throws 404 for unknown neighborhood
 */

import { NotFoundException } from '@nestjs/common'
import { AdminFieldAgentService } from '../admin-field-agent.service'
import { PrismaService } from '../../../prisma/prisma.service'
import type { UpdateFieldAgentZonesDto } from '../dto/update-zones.dto'

// ─── Constants ─────────────────────────────────────────────────────────────────

const AGENT_ID = 'agent-uuid-001'
const ADMIN_ID = 'admin-uuid-001'
const NBH_ID_1 = 'nbh-uuid-001'
const NBH_ID_2 = 'nbh-uuid-002'
const AUDIT_LOG_ID = 'audit-uuid-001'

// ─── Mocks ─────────────────────────────────────────────────────────────────────

const mockUserFindUnique = jest.fn()
const mockUserFindMany = jest.fn()
const mockNeighborhoodFindUnique = jest.fn()
const mockFanDeleteMany = jest.fn()
const mockFanCreateMany = jest.fn()
const mockAuditLogCreate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  user: {
    findUnique: mockUserFindUnique,
    findMany: mockUserFindMany,
  },
  neighborhood: {
    findUnique: mockNeighborhoodFindUnique,
  },
  fieldAgentNeighborhood: {
    deleteMany: mockFanDeleteMany,
    createMany: mockFanCreateMany,
  },
  auditLog: {
    create: mockAuditLogCreate,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

// ─── Test Suite ────────────────────────────────────────────────────────────────

describe('AdminFieldAgentService', () => {
  let service: AdminFieldAgentService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new AdminFieldAgentService(mockPrisma)
  })

  // ─── listFieldAgents ────────────────────────────────────────────────────────

  describe('listFieldAgents', () => {
    it('AC1 — returns all field agents with assigned neighborhood IDs', async () => {
      mockUserFindMany.mockResolvedValue([
        {
          id: AGENT_ID,
          phone: '01012345678',
          allowedNeighborhoods: [{ neighborhoodId: NBH_ID_1 }, { neighborhoodId: NBH_ID_2 }],
        },
      ])

      const result = await service.listFieldAgents()

      expect(result).toHaveLength(1)
      expect(result[0]).toEqual({
        id: AGENT_ID,
        phone: '01012345678',
        assignedNeighborhoodIds: [NBH_ID_1, NBH_ID_2],
      })
      expect(mockUserFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: 'field_agent' } }),
      )
    })

    it('AC1 — returns empty array when no field agents exist', async () => {
      mockUserFindMany.mockResolvedValue([])
      const result = await service.listFieldAgents()
      expect(result).toEqual([])
    })
  })

  // ─── getAgentZones ──────────────────────────────────────────────────────────

  describe('getAgentZones', () => {
    it('AC1 — returns zone assignment with neighborhood details', async () => {
      mockUserFindUnique.mockResolvedValue({
        id: AGENT_ID,
        phone: '01012345678',
        role: 'field_agent',
        allowedNeighborhoods: [
          { neighborhood: { id: NBH_ID_1, displayNameAr: 'المعادي' } },
        ],
      })

      const result = await service.getAgentZones(AGENT_ID)

      expect(result).toEqual({
        agentId: AGENT_ID,
        agentPhone: '01012345678',
        assignedNeighborhoods: [{ id: NBH_ID_1, displayNameAr: 'المعادي' }],
      })
    })

    it('AC1 — throws NotFoundException for unknown agent', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.getAgentZones('nonexistent')).rejects.toThrow(NotFoundException)
    })

    it('AC1 — throws NotFoundException when user is not a field_agent', async () => {
      mockUserFindUnique.mockResolvedValue({
        id: AGENT_ID,
        phone: '01099999999',
        role: 'customer',
        allowedNeighborhoods: [],
      })

      await expect(service.getAgentZones(AGENT_ID)).rejects.toThrow(NotFoundException)
    })
  })

  // ─── updateAgentZones ───────────────────────────────────────────────────────

  describe('updateAgentZones', () => {
    const dto: UpdateFieldAgentZonesDto = { neighborhoodIds: [NBH_ID_1, NBH_ID_2] }

    beforeEach(() => {
      mockUserFindUnique.mockResolvedValue({
        id: AGENT_ID,
        role: 'field_agent',
        allowedNeighborhoods: [{ neighborhoodId: NBH_ID_1 }],
      })
      // Simulate transaction: execute the callback synchronously with tx = mockPrisma
      mockTransaction.mockImplementation(async (fn: (tx: typeof mockPrisma) => Promise<unknown>) =>
        fn(mockPrisma),
      )
      mockFanDeleteMany.mockResolvedValue({ count: 1 })
      mockFanCreateMany.mockResolvedValue({ count: 2 })
      mockAuditLogCreate.mockResolvedValue({ id: AUDIT_LOG_ID })
    })

    it('AC2 — replaces assignments and returns new IDs', async () => {
      const result = await service.updateAgentZones(AGENT_ID, ADMIN_ID, dto)

      expect(result.agentId).toBe(AGENT_ID)
      expect(result.assignedNeighborhoodIds).toEqual([NBH_ID_1, NBH_ID_2])
      expect(mockFanDeleteMany).toHaveBeenCalledWith({ where: { agentId: AGENT_ID } })
      expect(mockFanCreateMany).toHaveBeenCalledWith({
        data: [
          { agentId: AGENT_ID, neighborhoodId: NBH_ID_1 },
          { agentId: AGENT_ID, neighborhoodId: NBH_ID_2 },
        ],
      })
    })

    it('AC5 — writes audit log with previous and new assignment IDs', async () => {
      await service.updateAgentZones(AGENT_ID, ADMIN_ID, dto)

      expect(mockAuditLogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'field_agent_zones_updated',
            entityType: 'field_agent',
            entityId: AGENT_ID,
            performedBy: ADMIN_ID,
            notes: expect.stringContaining(NBH_ID_1),
          }),
        }),
      )
    })

    it('AC2 — handles empty neighborhoodIds (removing all zones)', async () => {
      const emptyDto: UpdateFieldAgentZonesDto = { neighborhoodIds: [] }
      const result = await service.updateAgentZones(AGENT_ID, ADMIN_ID, emptyDto)

      expect(result.assignedNeighborhoodIds).toEqual([])
      expect(mockFanCreateMany).not.toHaveBeenCalled()
    })

    it('AC2 — throws NotFoundException for unknown agent', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.updateAgentZones('nonexistent', ADMIN_ID, dto)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  // ─── getNeighborhoodCoverage ────────────────────────────────────────────────

  describe('getNeighborhoodCoverage', () => {
    it('AC4 — returns coverage summary with counts and agents', async () => {
      const now = new Date('2026-04-20T10:00:00Z')
      mockNeighborhoodFindUnique.mockResolvedValue({
        id: NBH_ID_1,
        displayNameAr: 'المعادي',
        fieldAgentAssignments: [{ agent: { id: AGENT_ID, phone: '01012345678' } }],
        merchants: [
          { isActive: true, createdAt: now, fieldAgentId: AGENT_ID },
          { isActive: true, createdAt: new Date('2026-04-15T08:00:00Z'), fieldAgentId: AGENT_ID },
          { isActive: false, createdAt: new Date('2026-04-18T09:00:00Z'), fieldAgentId: AGENT_ID },
          { isActive: false, createdAt: new Date('2026-04-10T00:00:00Z'), fieldAgentId: null },
        ],
      })

      const result = await service.getNeighborhoodCoverage(NBH_ID_1)

      expect(result.neighborhoodId).toBe(NBH_ID_1)
      expect(result.displayNameAr).toBe('المعادي')
      expect(result.assignedAgents).toEqual([{ id: AGENT_ID, phone: '01012345678' }])
      expect(result.activeMerchantCount).toBe(2)
      expect(result.pendingApprovalCount).toBe(1) // isActive=false AND fieldAgentId set
      expect(result.lastOnboardingDate).toBe(now.toISOString())
    })

    it('AC4 — throws NotFoundException for unknown neighborhood', async () => {
      mockNeighborhoodFindUnique.mockResolvedValue(null)

      await expect(service.getNeighborhoodCoverage('nonexistent')).rejects.toThrow(NotFoundException)
    })
  })
})
