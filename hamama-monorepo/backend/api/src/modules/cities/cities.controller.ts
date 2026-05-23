/**
 * CitiesController — Story 12.8: Multi-City Expansion Controls
 *
 * Admin endpoints (AdminGuard):
 *   POST  /api/v1/admin/cities                        — create city
 *   PATCH /api/v1/admin/cities/:id                    — update city (e.g. launchStatus)
 *   GET   /api/v1/admin/cities                        — list all cities
 *   GET   /api/v1/admin/cities/:id                    — get city with neighborhoods
 *   POST  /api/v1/admin/cities/:id/neighborhoods      — create neighborhood inside city
 *
 * Public endpoints (no auth):
 *   GET   /api/v1/cities/by-gps?lat=&lng=             — city lookup by GPS
 *   POST  /api/v1/cities/waitlist                     — waitlist signup
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseFloatPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { CitiesService } from './cities.service'
import type {
  CreateCityRequest,
  UpdateCityRequest,
  CreateNeighborhoodInCityRequest,
  WaitlistSignupRequest,
} from '@hamama/shared-types'

// ─── Admin routes ────────────────────────────────────────────────────────────

@Controller('admin/cities')
@UseGuards(AdminGuard)
export class AdminCitiesController {
  constructor(private readonly service: CitiesService) {}

  /** POST /api/v1/admin/cities — create a city */
  @Post()
  async createCity(
    @Body() dto: CreateCityRequest,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createCity(dto, req.user.uid)
  }

  /** PATCH /api/v1/admin/cities/:id — update a city (including launchStatus) */
  @Patch(':id')
  async updateCity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCityRequest,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateCity(id, dto, req.user.uid)
  }

  /** GET /api/v1/admin/cities — list all cities */
  @Get()
  async listCities() {
    return this.service.listCities()
  }

  /** GET /api/v1/admin/cities/:id — get city with neighborhoods */
  @Get(':id')
  async getCityById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getCityById(id)
  }

  /** POST /api/v1/admin/cities/:id/neighborhoods — create neighborhood in city */
  @Post(':id/neighborhoods')
  async createNeighborhoodInCity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateNeighborhoodInCityRequest,
  ) {
    return this.service.createNeighborhoodInCity(id, dto)
  }
}

// ─── Public routes ───────────────────────────────────────────────────────────

@Controller('cities')
export class PublicCitiesController {
  constructor(private readonly service: CitiesService) {}

  /**
   * GET /api/v1/cities/by-gps?lat=&lng=
   * AC2: Pre-launch routing — returns city launchStatus so app can show waitlist.
   * No auth required (customer may not be logged in yet).
   */
  @Get('by-gps')
  async getCityByGps(
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
  ) {
    return this.service.getCityByGps(lat, lng)
  }

  /**
   * POST /api/v1/cities/waitlist
   * AC2: Register phone/email for pre-launch waitlist.
   */
  @Post('waitlist')
  async registerWaitlist(@Body() dto: WaitlistSignupRequest) {
    return this.service.registerWaitlist(dto)
  }
}
