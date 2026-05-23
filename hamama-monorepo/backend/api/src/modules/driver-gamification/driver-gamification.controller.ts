/**
 * DriverGamificationController — Story 14-2: Driver Earnings Challenges & Bonuses
 *
 * Routes (all under global prefix /api/v1):
 *   GET   /api/v1/driver/challenges            — driver: get active challenges + progress
 *   GET   /api/v1/admin/driver-challenges       — admin: list all challenge definitions
 *   PATCH /api/v1/admin/driver-challenges/:id/deactivate  — admin: deactivate a challenge
 */
import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { DriverGamificationService } from './driver-gamification.service'
import { DriverGuard } from '../../common/guards/driver.guard'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type {
  DriverChallengesSummary,
  AdminDriverChallengeRow,
  DriverChallengeDefinition,
} from '@hamama/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

@Controller()
export class DriverGamificationController {
  constructor(
    private readonly gamificationService: DriverGamificationService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * AC1–AC5: Return active daily + weekly challenges with progress for the current driver.
   */
  @Get('driver/challenges')
  @UseGuards(DriverGuard)
  async getDriverChallenges(
    @Req() req: AuthenticatedRequest,
  ): Promise<DriverChallengesSummary> {
    const driver = await this.prisma.driver.findUniqueOrThrow({
      where: { userId: req.user.uid },
      select: { id: true },
    })
    return this.gamificationService.getDriverChallenges(driver.id)
  }

  /**
   * AC7: Admin — list all challenge definitions with active/completed driver counts.
   */
  @Get('admin/driver-challenges')
  @UseGuards(AdminGuard)
  async listAdminChallenges(): Promise<AdminDriverChallengeRow[]> {
    return this.gamificationService.listAdminChallenges()
  }

  /**
   * AC7: Admin — deactivate a challenge (stops showing to new drivers).
   */
  @Patch('admin/driver-challenges/:id/deactivate')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.OK)
  async deactivateChallenge(
    @Param('id', ParseUUIDPipe) challengeId: string,
  ): Promise<DriverChallengeDefinition> {
    return this.gamificationService.deactivateChallenge(challengeId)
  }
}
