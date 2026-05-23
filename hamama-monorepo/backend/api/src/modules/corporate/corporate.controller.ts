/**
 * Corporate Controller — Story 12.4: B2B Corporate Catering Accounts
 *
 * Admin endpoints (AdminGuard):
 *   POST   /api/v1/admin/corporate-accounts
 *   PATCH  /api/v1/admin/corporate-accounts/:id
 *   POST   /api/v1/admin/corporate-accounts/:id/members
 *   GET    /api/v1/admin/corporate-accounts
 *
 * Customer endpoints (CustomerGuard + confirmed CorporateMember):
 *   GET    /api/v1/corporate/me
 *   POST   /api/v1/corporate/orders/validate
 *   POST   /api/v1/corporate/orders
 *
 * All responses wrapped in { data: T } via global TransformInterceptor.
 */
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common'
import { Req } from '@nestjs/common'
import { CorporateService } from './corporate.service'
import { AdminGuard } from '../../common/guards/admin.guard'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { CreateCorporateAccountDto, UpdateCorporateAccountDto } from './dto/create-corporate-account.dto'
import { InviteMemberDto } from './dto/invite-member.dto'
import { CreateCorporateOrderDto } from './dto/create-corporate-order.dto'

@Controller()
export class CorporateController {
  constructor(private readonly service: CorporateService) {}

  // ─── Admin: Account Management ────────────────────────────────────────────

  @Post('admin/corporate-accounts')
  @UseGuards(AdminGuard)
  async createAccount(
    @Body() dto: CreateCorporateAccountDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createAccount(dto, req.user.uid)
  }

  @Patch('admin/corporate-accounts/:id')
  @UseGuards(AdminGuard)
  async updateAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCorporateAccountDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateAccount(id, dto, req.user.uid)
  }

  @Post('admin/corporate-accounts/:id/members')
  @UseGuards(AdminGuard)
  async inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.inviteMember(id, dto, req.user.uid)
  }

  @Get('admin/corporate-accounts')
  @UseGuards(AdminGuard)
  async listAccounts() {
    return this.service.listAccounts()
  }

  // ─── Customer: Corporate Accounts & Ordering ─────────────────────────────

  @Get('corporate/me')
  @UseGuards(CustomerGuard)
  async getMyCorporateAccounts(@Req() req: AuthenticatedRequest) {
    return this.service.getMyCorporateAccounts(req.user.uid)
  }

  @Post('corporate/orders/validate')
  @UseGuards(CustomerGuard)
  async validateCorporateOrder(
    @Body() dto: CreateCorporateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.validateCorporateOrder(dto, req.user.uid)
  }

  @Post('corporate/orders')
  @UseGuards(CustomerGuard)
  async createCorporateOrder(
    @Body() dto: CreateCorporateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createCorporateOrder(dto, req.user.uid, req.user.neighborhoodId)
  }
}
