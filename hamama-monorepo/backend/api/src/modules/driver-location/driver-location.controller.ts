/**
 * DriverLocationController — Story 13-1: Real-time Driver GPS Map
 *
 * Routes (all under global prefix /api/v1):
 *   POST  /api/v1/driver/location                     — driver pushes GPS position (DriverGuard)
 *   GET   /api/v1/orders/:id/driver-location           — customer polls driver position (CustomerGuard)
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
import { DriverGuard } from '../../common/guards/driver.guard'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { DriverLocationService } from './driver-location.service'
import type { PushDriverLocationRequest } from '@hamama/shared-types'

// ─── Driver routes ────────────────────────────────────────────────────────────

@Controller('driver')
@UseGuards(DriverGuard)
export class DriverLocationController {
  constructor(private readonly service: DriverLocationService) {}

  /**
   * POST /api/v1/driver/location
   * Driver app posts current lat/lng every ~5 s while order is picked_up.
   */
  @Post('location')
  async pushLocation(
    @Body() dto: PushDriverLocationRequest,
    @Req() req: AuthenticatedRequest,
  ) {
    const update = await this.service.storeLocation(req.user.uid, dto)
    return { data: update }
  }
}

// ─── Customer routes ──────────────────────────────────────────────────────────

@Controller('orders')
@UseGuards(CustomerGuard)
export class CustomerDriverLocationController {
  constructor(private readonly service: DriverLocationService) {}

  /**
   * GET /api/v1/orders/:id/driver-location
   * Returns latest DriverLocationUpdate or { data: null } if stale/unavailable.
   */
  @Get(':id/driver-location')
  async getDriverLocation(@Param('id', ParseUUIDPipe) orderId: string) {
    const location = await this.service.getLocation(orderId)
    return { data: location }
  }
}
