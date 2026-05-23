/**
 * NeighborhoodsController — Story 3.1: GPS Location Detection & Neighborhood Assignment
 *
 * Routes (all under global prefix /api/v1):
 *   GET /api/v1/neighborhoods/nearest?lat=X&lng=Y  — find nearest neighborhood (CustomerGuard)
 *   GET /api/v1/neighborhoods                       — list all active neighborhoods (CustomerGuard)
 *
 * All endpoints protected by CustomerGuard — requires Firebase ID token with role=customer.
 */
import {
  Controller,
  Get,
  Query,
  ParseFloatPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { NeighborhoodsService } from './neighborhoods.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { NearestNeighborhoodDto } from './dto/nearest-neighborhood.dto'

@Controller('neighborhoods')
@UseGuards(CustomerGuard)
export class NeighborhoodsController {
  constructor(private readonly neighborhoodsService: NeighborhoodsService) {}

  /**
   * GET /api/v1/neighborhoods/nearest?lat=X&lng=Y
   *
   * Returns the nearest neighborhood to the supplied GPS coordinates.
   * Throws 404 if no neighborhood covers the point.
   *
   * AC1/AC2: Called during OTP onboarding after GPS permission granted.
   * AC4: Called on pin drag inside GPSLocationPicker (debounced 500ms).
   */
  @Get('nearest')
  @HttpCode(HttpStatus.OK)
  async findNearest(
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
  ): Promise<{ data: NearestNeighborhoodDto }> {
    const neighborhood = await this.neighborhoodsService.findNearest(lat, lng)
    return { data: neighborhood }
  }

  /**
   * GET /api/v1/neighborhoods
   *
   * Returns all active neighborhoods — for manual selection when GPS is denied.
   * AC3: Shown in neighborhood-select screen as a searchable list.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async findAll(): Promise<{ data: NearestNeighborhoodDto[] }> {
    const neighborhoods = await this.neighborhoodsService.findAll()
    return { data: neighborhoods }
  }
}
