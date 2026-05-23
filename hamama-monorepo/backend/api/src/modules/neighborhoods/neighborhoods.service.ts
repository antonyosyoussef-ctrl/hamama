import { Injectable, NotFoundException } from '@nestjs/common'
import { NeighborhoodsRepository } from './neighborhoods.repository'
import type { NearestNeighborhoodDto } from './dto/nearest-neighborhood.dto'

/**
 * NeighborhoodsService — Story 3.1
 *
 * Business logic for neighborhood resolution.
 */
@Injectable()
export class NeighborhoodsService {
  constructor(private readonly repository: NeighborhoodsRepository) {}

  /**
   * Find nearest neighborhood to a customer's GPS coordinates.
   * Throws NotFoundException if no neighborhood covers the given point.
   *
   * AC1/AC2: Called after GPS permission is granted during OTP step.
   */
  async findNearest(lat: number, lng: number): Promise<NearestNeighborhoodDto> {
    const neighborhood = await this.repository.findNearest(lat, lng)
    if (!neighborhood) {
      throw new NotFoundException({
        message: 'No neighborhood found at this location',
        code: 'NEIGHBORHOOD_NOT_FOUND',
      })
    }
    return neighborhood
  }

  /**
   * List all active neighborhoods for manual selection.
   * AC3: shown when GPS is denied or unavailable.
   */
  async findAll(): Promise<NearestNeighborhoodDto[]> {
    return this.repository.findAll()
  }
}
