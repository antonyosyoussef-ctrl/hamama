/**
 * ReferralController — Story 7.3
 *
 * GET  /api/v1/referrals/me/code     — Get or create referral code for the authenticated customer
 * POST /api/v1/referrals/apply       — Attribute a referral code to the authenticated new user
 * GET  /api/v1/referrals/me/rewards  — List earned referral rewards
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ReferralService } from './referral.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { ApplyReferralDto } from './dto/apply-referral.dto'

@Controller('referrals')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  /**
   * GET /api/v1/referrals/me/code
   * Returns the customer's unique referral code + deep-link share URL.
   * Creates the code on first call (idempotent).
   */
  @Get('me/code')
  @UseGuards(CustomerGuard)
  async getMyCode(@Req() req: AuthenticatedRequest) {
    const data = await this.referralService.getOrCreateCode(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/referrals/apply
   * Body: { code: "ABC12345" }
   * Attribute a referral code to the currently authenticated new user.
   * Must be called right after OTP registration.
   */
  @Post('apply')
  @UseGuards(CustomerGuard)
  async applyReferral(
    @Body() dto: ApplyReferralDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.referralService.applyReferral(dto, req.user.uid)
    return { data }
  }

  /**
   * GET /api/v1/referrals/me/rewards
   * Returns the list of rewards credited to the authenticated customer.
   */
  @Get('me/rewards')
  @UseGuards(CustomerGuard)
  async getMyRewards(@Req() req: AuthenticatedRequest) {
    const data = await this.referralService.getRewards(req.user.uid)
    return { data }
  }
}
