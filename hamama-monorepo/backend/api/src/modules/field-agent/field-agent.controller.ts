/**
 * FieldAgentController — Story 5.1: Field Agent Merchant Onboarding Flow
 *
 * Routes (all under global prefix /api/v1):
 *   POST /api/v1/field-agent/merchants/onboard  — create merchant + products in one session
 *
 * Protected by FieldAgentGuard — requires Firebase ID token with role=field_agent.
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import { FieldAgentGuard } from '../../common/guards/field-agent.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { NeighborhoodsService } from '../neighborhoods/neighborhoods.service'
import type { NearestNeighborhoodDto } from '../neighborhoods/dto/nearest-neighborhood.dto'
import { OnboardMerchantDto } from './dto/onboard-merchant.dto'
import { FieldAgentService, type OnboardingResult } from './field-agent.service'

@Controller('field-agent')
@UseGuards(FieldAgentGuard)
export class FieldAgentController {
  constructor(
    private readonly fieldAgentService: FieldAgentService,
    private readonly neighborhoodsService: NeighborhoodsService,
  ) {}

  /**
   * GET /api/v1/field-agent/neighborhoods
   *
   * Returns all active neighborhoods so the field agent can select the correct
   * neighborhood for the merchant being onboarded.
   *
   * Review fix F1: replaces hardcoded neighborhoodId in the wizard UI.
   */
  @Get('neighborhoods')
  @HttpCode(HttpStatus.OK)
  async listNeighborhoods(): Promise<{ data: NearestNeighborhoodDto[] }> {
    const neighborhoods = await this.neighborhoodsService.findAll()
    return { data: neighborhoods }
  }

  /**
   * POST /api/v1/field-agent/merchants/onboard
   *
   * Field agent submits the complete onboarding session:
   *  - Merchant user is created (role=merchant)
   *  - Merchant profile with GPS location is created (is_active=false)
   *  - Initial product catalog is seeded (all is_available=true)
   *
   * AC2: Returns merchantId, userId, productsCreated on success.
   * AC3: Returns 409 if phone already registered.
   */
  @Post('merchants/onboard')
  @HttpCode(HttpStatus.CREATED)
  async onboardMerchant(
    @Body() dto: OnboardMerchantDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: OnboardingResult }> {
    const result = await this.fieldAgentService.onboardMerchant(req.user.uid, dto)
    return { data: result }
  }
}
