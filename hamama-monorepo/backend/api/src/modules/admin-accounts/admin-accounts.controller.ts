/**
 * AdminAccountsController — Story 9.3: Account Activation & Deactivation
 *
 * GET  /api/v1/admin/accounts/search?phone=  — Search user by phone
 * POST /api/v1/admin/accounts/:uid/deactivate — Suspend account + revoke Firebase tokens
 * POST /api/v1/admin/accounts/:uid/reactivate — Restore account
 *
 * All endpoints protected by AdminGuard (role='admin' Firebase claim).
 */
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { AdminAccountsService } from './admin-accounts.service'
import { AccountStatusUpdateDto } from './dto/account-status-update.dto'
import type {
  AdminAccountSearchResult,
  AccountStatusUpdateResponse,
} from '@hamama/shared-types'

@Controller('admin/accounts')
@UseGuards(AdminGuard)
export class AdminAccountsController {
  constructor(private readonly service: AdminAccountsService) {}

  /**
   * GET /api/v1/admin/accounts/search?phone=+201012345678
   * AC1 — returns account status, role, and basic profile metadata.
   */
  @Get('search')
  async searchByPhone(
    @Query('phone') phone: string,
  ): Promise<{ data: AdminAccountSearchResult }> {
    const data = await this.service.searchByPhone(phone)
    return { data }
  }

  /**
   * POST /api/v1/admin/accounts/:uid/deactivate
   * AC2, AC4, AC5 — suspend account, revoke Firebase tokens, require reason, write audit log.
   */
  @Post(':uid/deactivate')
  async deactivate(
    @Param('uid') uid: string,
    @Body() dto: AccountStatusUpdateDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AccountStatusUpdateResponse> {
    return this.service.deactivate(uid, req.user.uid, dto)
  }

  /**
   * POST /api/v1/admin/accounts/:uid/reactivate
   * AC3, AC4 — restore account to active, write audit log.
   */
  @Post(':uid/reactivate')
  async reactivate(
    @Param('uid') uid: string,
    @Body() dto: AccountStatusUpdateDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AccountStatusUpdateResponse> {
    return this.service.reactivate(uid, req.user.uid, dto)
  }
}
