/**
 * CustomersController — Story 3.1 + 3.2: Customer Address Management
 *                       Story 3.3: Last Order Summary
 *                       Story 7.5: Senior Profile Settings
 *
 * Routes (all under global prefix /api/v1):
 *   POST   /api/v1/customers/me/addresses            — save delivery address
 *   GET    /api/v1/customers/me/addresses            — list all saved addresses
 *   DELETE /api/v1/customers/me/addresses/:addressId  — delete specific address
 *   GET    /api/v1/customers/me/last-order           — last delivered order summary
 *   PATCH  /api/v1/customers/me/profile              — update senior profile settings
 *
 * Protected by CustomerGuard — requires Firebase ID token with role=customer.
 */
import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common'
import { CustomersService } from './customers.service'
import { SaveAddressDto } from './dto/save-address.dto'
import { UpdateSeniorProfileDto } from './dto/update-senior-profile.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

@Controller('customers/me')
@UseGuards(CustomerGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  /**
   * POST /api/v1/customers/me/addresses
   *
   * Saves a delivery address for the authenticated customer.
   * When isDefault=true, clears any existing default first.
   *
   * Story 3.1 AC2/AC3/AC4, Story 3.2 AC1.
   */
  @Post('addresses')
  @HttpCode(HttpStatus.OK)
  async saveAddress(
    @Body() dto: SaveAddressDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.customersService.saveAddress(req.user.uid, dto)
    return result
  }

  /**
   * GET /api/v1/customers/me/addresses
   *
   * Returns all saved delivery addresses for the authenticated customer,
   * sorted by isDefault DESC, createdAt DESC.
   *
   * Story 3.2 AC1/AC2.
   */
  @Get('addresses')
  async getAddresses(@Req() req: AuthenticatedRequest) {
    return this.customersService.getAddresses(req.user.uid)
  }

  /**
   * DELETE /api/v1/customers/me/addresses/:addressId
   *
   * Deletes a specific address owned by the authenticated customer.
   * Throws NotFoundException if address not found or not owned.
   * Does NOT auto-promote another default — customer must choose.
   *
   * Story 3.2 AC3.
   */
  @Delete('addresses/:addressId')
  async deleteAddress(
    @Param('addressId', ParseUUIDPipe) addressId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.customersService.deleteAddress(req.user.uid, addressId)
  }

  /**
   * GET /api/v1/customers/me/last-order
   *
   * Returns the last delivered order summary for the authenticated customer.
   * Returns { data: null } if no delivered orders exist.
   *
   * Story 3.3 AC6.
   */
  @Get('last-order')
  async getLastOrder(@Req() req: AuthenticatedRequest) {
    const result = await this.customersService.getLastOrder(req.user.uid)
    return { data: result }
  }

  /**
   * PATCH /api/v1/customers/me/profile
   *
   * Updates senior profile settings: isSenior flag + optional trusted contact phone.
   * Pass trustedContactPhone=null to remove the existing phone (AC6 — right to remove).
   *
   * Story 7.5 AC1/AC2/AC6.
   */
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  async updateSeniorProfile(
    @Body() dto: UpdateSeniorProfileDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.customersService.updateSeniorProfile(req.user.uid, dto)
  }
}
