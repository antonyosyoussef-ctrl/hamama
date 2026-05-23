/**
 * LaunchReadinessController — Story 15-6: Launch Readiness Dashboard
 *
 * All endpoints are admin-only (AdminGuard).
 *
 *   GET  /api/v1/admin/launch-readiness             — list all neighborhoods with readiness scores
 *   GET  /api/v1/admin/launch-readiness/:id         — single neighborhood readiness
 *   POST /api/v1/admin/launch-readiness/:id/launch  — set status='active', write log, blast FCM
 *   POST /api/v1/admin/launch-readiness/:id/suspend — set status='suspended'
 *   POST /api/v1/admin/launch-readiness/:id/go-no-go-email — send Go/No-Go Nodemailer email
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { LaunchReadinessService } from './launch-readiness.service'

interface GoNoGoEmailDto {
  decision: 'go' | 'no-go'
  recipientEmail: string
}

@Controller('admin/launch-readiness')
@UseGuards(AdminGuard)
export class LaunchReadinessController {
  constructor(private readonly service: LaunchReadinessService) {}

  /** GET /api/v1/admin/launch-readiness — list all neighborhoods with readiness */
  @Get()
  async listAll() {
    const data = await this.service.listNeighborhoodsWithReadiness()
    return { data }
  }

  /** GET /api/v1/admin/launch-readiness/:id — single neighborhood readiness */
  @Get(':id')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.service.getNeighborhoodReadiness(id)
    return { data }
  }

  /** POST /api/v1/admin/launch-readiness/:id/launch */
  @Post(':id/launch')
  async launch(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.launchNeighborhood(id, req.user.uid)
  }

  /** POST /api/v1/admin/launch-readiness/:id/suspend */
  @Post(':id/suspend')
  async suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.suspendNeighborhood(id, req.user.uid)
  }

  /** POST /api/v1/admin/launch-readiness/:id/go-no-go-email */
  @Post(':id/go-no-go-email')
  async sendGoNoGoEmail(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GoNoGoEmailDto,
  ) {
    return this.service.sendGoNoGoEmail(id, dto.decision, dto.recipientEmail)
  }
}
