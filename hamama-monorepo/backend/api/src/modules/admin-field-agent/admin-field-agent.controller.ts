/**
 * AdminFieldAgentController — Story 9.6: Field Agent Zone Assignment
 *
 * Routes (all under global prefix /api/v1):
 *   GET  /admin/field-agents                             — list all field agents
 *   GET  /admin/field-agents/:agentId/zones              — get agent's zone assignments
 *   PUT  /admin/field-agents/:agentId/zones              — update zone assignments + audit log
 *   GET  /admin/neighborhoods/:neighborhoodId/coverage   — neighborhood coverage summary
 *
 * All endpoints protected by AdminGuard (role='admin').
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { AdminFieldAgentService } from './admin-field-agent.service'
import { UpdateFieldAgentZonesDto } from './dto/update-zones.dto'
import type {
  FieldAgentProfile,
  FieldAgentZoneAssignment,
  UpdateFieldAgentZonesResponse,
  NeighborhoodCoverageSummary,
} from '@hamama/shared-types'

@Controller()
@UseGuards(AdminGuard)
export class AdminFieldAgentController {
  constructor(private readonly service: AdminFieldAgentService) {}

  /**
   * GET /api/v1/admin/field-agents
   * List all field agents with their assigned neighborhood IDs.
   */
  @Get('admin/field-agents')
  async listFieldAgents(): Promise<{ data: FieldAgentProfile[] }> {
    const data = await this.service.listFieldAgents()
    return { data }
  }

  /**
   * GET /api/v1/admin/field-agents/:agentId/zones
   * AC1 — Get current zone assignments for a field agent.
   */
  @Get('admin/field-agents/:agentId/zones')
  async getAgentZones(
    @Param('agentId') agentId: string,
  ): Promise<{ data: FieldAgentZoneAssignment }> {
    const data = await this.service.getAgentZones(agentId)
    return { data }
  }

  /**
   * PUT /api/v1/admin/field-agents/:agentId/zones
   * AC2, AC5 — Replace zone assignments and write audit log.
   */
  @Put('admin/field-agents/:agentId/zones')
  @HttpCode(HttpStatus.OK)
  async updateAgentZones(
    @Param('agentId') agentId: string,
    @Body() dto: UpdateFieldAgentZonesDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: UpdateFieldAgentZonesResponse }> {
    const data = await this.service.updateAgentZones(agentId, req.user.uid, dto)
    return { data }
  }

  /**
   * GET /api/v1/admin/neighborhoods/:neighborhoodId/coverage
   * AC4 — Neighborhood coverage: assigned agents, merchant counts, last onboarding date.
   */
  @Get('admin/neighborhoods/:neighborhoodId/coverage')
  async getNeighborhoodCoverage(
    @Param('neighborhoodId') neighborhoodId: string,
  ): Promise<{ data: NeighborhoodCoverageSummary }> {
    const data = await this.service.getNeighborhoodCoverage(neighborhoodId)
    return { data }
  }
}
