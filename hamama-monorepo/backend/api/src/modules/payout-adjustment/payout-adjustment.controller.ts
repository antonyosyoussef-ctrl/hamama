/**
 * PayoutAdjustmentController — Story 9.5: Manual Payout Override with Audit Log
 *
 * Routes (all under global prefix /api/v1):
 *   POST /api/v1/admin/payout/adjustment
 *     — Apply a manual balance adjustment to a driver or merchant account.
 *   GET  /api/v1/admin/payout/adjustment/history?targetType=driver|merchant&targetId=<uuid>
 *     — List all manual adjustments for a given account (audit view, AC6).
 *
 * Both endpoints are protected by AdminGuard (role='admin').
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { PayoutAdjustmentService } from './payout-adjustment.service'
import type {
  ManualPayoutAdjustmentRequest,
  ManualPayoutAdjustmentResponse,
  ManualAdjustmentTransaction,
} from '@hamama/shared-types'

@Controller('admin/payout')
@UseGuards(AdminGuard)
export class PayoutAdjustmentController {
  constructor(private readonly service: PayoutAdjustmentService) {}

  /**
   * POST /api/v1/admin/payout/adjustment
   *
   * AC2, AC3, AC4, AC5: Apply validated adjustment, record transaction,
   * update balance, send notification.
   * AC7: AdminGuard rejects non-admins.
   */
  @Post('adjustment')
  @HttpCode(HttpStatus.OK)
  async applyAdjustment(
    @Body() body: ManualPayoutAdjustmentRequest,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: ManualPayoutAdjustmentResponse }> {
    const result = await this.service.applyAdjustment(req.user.uid, body)
    return { data: result }
  }

  /**
   * GET /api/v1/admin/payout/adjustment/history?targetType=driver&targetId=<uuid>
   *
   * AC6: Returns adjustment history with badge metadata for a given account.
   */
  @Get('adjustment/history')
  @HttpCode(HttpStatus.OK)
  async getHistory(
    @Query('targetType') targetType: string,
    @Query('targetId') targetId: string,
  ): Promise<{ data: ManualAdjustmentTransaction[] }> {
    const safeType = targetType === 'merchant' ? 'merchant' : 'driver'
    const data = await this.service.getAdjustmentHistory(safeType, targetId ?? '')
    return { data }
  }
}
