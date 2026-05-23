/**
 * AdminFieldAgentService — Story 9.6: Field Agent Zone Assignment
 *
 * Provides:
 *   listFieldAgents()          — list all users with role=field_agent + their zone counts
 *   getAgentZones()            — get full neighborhood list for one field agent
 *   updateAgentZones()         — replace zone assignments atomically + write audit log
 *   getNeighborhoodCoverage()  — coverage summary for a single neighborhood
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  FieldAgentZoneAssignment,
  UpdateFieldAgentZonesResponse,
  NeighborhoodCoverageSummary,
  FieldAgentProfile,
} from '@hamama/shared-types'
import type { UpdateFieldAgentZonesDto } from './dto/update-zones.dto'

@Injectable()
export class AdminFieldAgentService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── AC1: List all field agents with zone summary ──────────────────────────

  async listFieldAgents(): Promise<FieldAgentProfile[]> {
    const agents = await this.prisma.user.findMany({
      where: { role: 'field_agent' },
      select: {
        id: true,
        phone: true,
        allowedNeighborhoods: {
          select: { neighborhoodId: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    return agents.map((a) => ({
      id: a.id,
      phone: a.phone,
      assignedNeighborhoodIds: a.allowedNeighborhoods.map((an) => an.neighborhoodId),
    }))
  }

  // ─── AC1: Get zone assignments for one field agent ─────────────────────────

  async getAgentZones(agentId: string): Promise<FieldAgentZoneAssignment> {
    const agent = await this.prisma.user.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        phone: true,
        role: true,
        allowedNeighborhoods: {
          select: {
            neighborhood: {
              select: { id: true, displayNameAr: true },
            },
          },
        },
      },
    })

    if (!agent || agent.role !== 'field_agent') {
      throw new NotFoundException({
        message: 'المندوب الميداني غير موجود',
        code: 'FIELD_AGENT_NOT_FOUND',
      })
    }

    return {
      agentId: agent.id,
      agentPhone: agent.phone,
      assignedNeighborhoods: agent.allowedNeighborhoods.map((an) => ({
        id: an.neighborhood.id,
        displayNameAr: an.neighborhood.displayNameAr,
      })),
    }
  }

  // ─── AC2, AC5: Update zone assignments + audit log ─────────────────────────

  async updateAgentZones(
    agentId: string,
    adminId: string,
    dto: UpdateFieldAgentZonesDto,
  ): Promise<UpdateFieldAgentZonesResponse> {
    // Verify the agent exists and has role=field_agent
    const agent = await this.prisma.user.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        role: true,
        allowedNeighborhoods: { select: { neighborhoodId: true } },
      },
    })

    if (!agent || agent.role !== 'field_agent') {
      throw new NotFoundException({
        message: 'المندوب الميداني غير موجود',
        code: 'FIELD_AGENT_NOT_FOUND',
      })
    }

    const previousIds = agent.allowedNeighborhoods.map((an) => an.neighborhoodId)
    const newIds = dto.neighborhoodIds

    // Story 12.8: Validate all assigned neighborhoods belong to the same city
    if (newIds.length > 0) {
      const neighborhoods = await this.prisma.neighborhood.findMany({
        where: { id: { in: newIds } },
        select: { id: true, cityId: true },
      })
      const cityIds = [...new Set(neighborhoods.map((n) => n.cityId))]
      if (cityIds.length > 1) {
        throw new BadRequestException({
          message: 'يجب أن تنتمي جميع مناطق المندوب لمدينة واحدة',
          code: 'CROSS_CITY_ZONES_REJECTED',
        })
      }
    }

    // Atomic: delete all existing, insert new ones, write audit log
    const auditLog = await this.prisma.$transaction(async (tx) => {
      // 1. Remove all current assignments for this agent
      await tx.fieldAgentNeighborhood.deleteMany({ where: { agentId } })

      // 2. Insert new assignments
      if (newIds.length > 0) {
        await tx.fieldAgentNeighborhood.createMany({
          data: newIds.map((neighborhoodId) => ({ agentId, neighborhoodId })),
        })
      }

      // 3. Audit log — AC5
      return tx.auditLog.create({
        data: {
          action: 'field_agent_zones_updated',
          entityType: 'field_agent',
          entityId: agentId,
          performedBy: adminId,
          notes: JSON.stringify({ previous: previousIds, updated: newIds }),
        },
        select: { id: true },
      })
    })

    return {
      agentId,
      assignedNeighborhoodIds: newIds,
      auditLogId: auditLog.id,
    }
  }

  // ─── AC4: Neighborhood coverage summary ───────────────────────────────────

  async getNeighborhoodCoverage(neighborhoodId: string): Promise<NeighborhoodCoverageSummary> {
    const neighborhood = await this.prisma.neighborhood.findUnique({
      where: { id: neighborhoodId },
      select: {
        id: true,
        displayNameAr: true,
        fieldAgentAssignments: {
          select: {
            agent: { select: { id: true, phone: true } },
          },
        },
        merchants: {
          select: {
            isActive: true,
            createdAt: true,
            fieldAgentId: true,
          },
        },
      },
    })

    if (!neighborhood) {
      throw new NotFoundException({
        message: 'المنطقة غير موجودة',
        code: 'NEIGHBORHOOD_NOT_FOUND',
      })
    }

    const activeMerchantCount = neighborhood.merchants.filter((m) => m.isActive).length
    const pendingApprovalCount = neighborhood.merchants.filter((m) => !m.isActive && m.fieldAgentId !== null).length

    // Last onboarding: latest merchant.createdAt where field_agent_id is set
    const onboardedDates = neighborhood.merchants
      .filter((m) => m.fieldAgentId !== null)
      .map((m) => m.createdAt)
    const lastOnboardingDate =
      onboardedDates.length > 0
        ? new Date(Math.max(...onboardedDates.map((d) => d.getTime()))).toISOString()
        : null

    return {
      neighborhoodId: neighborhood.id,
      displayNameAr: neighborhood.displayNameAr,
      assignedAgents: neighborhood.fieldAgentAssignments.map((fa) => ({
        id: fa.agent.id,
        phone: fa.agent.phone,
      })),
      activeMerchantCount,
      pendingApprovalCount,
      lastOnboardingDate,
    }
  }
}
