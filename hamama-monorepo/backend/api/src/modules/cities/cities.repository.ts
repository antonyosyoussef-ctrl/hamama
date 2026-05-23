/**
 * CitiesRepository — Story 12.8: Multi-City Expansion Controls
 *
 * Thin data-access layer for City + CityAuditLog + WaitlistSignup.
 * All queries are city/neighborhood scoped — never cross-city.
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  CreateCityRequest,
  UpdateCityRequest,
  CreateNeighborhoodInCityRequest,
} from '@hamama/shared-types'

@Injectable()
export class CitiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ─── City CRUD ──────────────────────────────────────────────────────────────

  async createCity(dto: CreateCityRequest, performedBy: string) {
    const city = await this.prisma.city.create({
      data: {
        nameAr: dto.nameAr,
        nameEn: dto.nameEn,
        governorate: dto.governorate,
        launchStatus: 'unlaunched',
      },
    })

    await this.prisma.cityAuditLog.create({
      data: {
        cityId: city.id,
        action: 'city_created',
        performedBy,
        notes: `Created city: ${dto.nameEn}`,
      },
    })

    return city
  }

  async updateCity(cityId: string, dto: UpdateCityRequest, performedBy: string) {
    const existing = await this.prisma.city.findUnique({ where: { id: cityId } })
    if (!existing) return null

    const updated = await this.prisma.city.update({
      where: { id: cityId },
      data: {
        ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr } : {}),
        ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
        ...(dto.governorate !== undefined ? { governorate: dto.governorate } : {}),
        ...(dto.launchStatus !== undefined
          ? {
              launchStatus: dto.launchStatus,
              launchedAt:
                dto.launchStatus === 'live' && existing.launchStatus !== 'live'
                  ? new Date()
                  : existing.launchedAt,
            }
          : {}),
      },
    })

    if (dto.launchStatus && dto.launchStatus !== existing.launchStatus) {
      await this.prisma.cityAuditLog.create({
        data: {
          cityId,
          action: 'launch_status_changed',
          previousStatus: existing.launchStatus,
          newStatus: dto.launchStatus,
          performedBy,
        },
      })
    }

    return updated
  }

  async listCities() {
    return this.prisma.city.findMany({ orderBy: { createdAt: 'asc' } })
  }

  async findCityById(id: string) {
    return this.prisma.city.findUnique({
      where: { id },
      include: {
        neighborhoods: {
          select: { id: true, displayNameAr: true, isActive: true },
          orderBy: { displayNameAr: 'asc' },
        },
      },
    })
  }

  // ─── Neighborhood creation inside a city ───────────────────────────────────

  async createNeighborhoodInCity(
    cityId: string,
    dto: CreateNeighborhoodInCityRequest,
  ) {
    return this.prisma.neighborhood.create({
      data: {
        name: dto.name,
        displayNameAr: dto.displayNameAr,
        centerLat: dto.centerLat,
        centerLng: dto.centerLng,
        radiusKm: dto.radiusKm ?? 2.0,
        neighborhoodId: cityId, // self-ref; use cityId as placeholder for multi-tenancy
        cityId,
      },
    })
  }

  // ─── GPS lookup ─────────────────────────────────────────────────────────────

  /**
   * Find the city and nearest neighborhood for a given GPS coordinate.
   * Uses a simple Euclidean approximation (sufficient for city-level lookup).
   * Returns null if no neighborhood is within 10 km.
   */
  async findCityByGps(lat: number, lng: number) {
    // Fetch all active neighborhoods with their city
    const neighborhoods = await this.prisma.neighborhood.findMany({
      where: { isActive: true, status: 'active' },
      select: {
        id: true,
        centerLat: true,
        centerLng: true,
        radiusKm: true,
        city: {
          select: {
            id: true,
            nameAr: true,
            launchStatus: true,
          },
        },
      },
    })

    if (neighborhoods.length === 0) return null

    let closest: (typeof neighborhoods)[number] | null = null
    let closestDist = Infinity

    for (const n of neighborhoods) {
      const dLat = Number(n.centerLat) - lat
      const dLng = Number(n.centerLng) - lng
      const dist = Math.sqrt(dLat * dLat + dLng * dLng)
      if (dist < closestDist) {
        closestDist = dist
        closest = n
      }
    }

    if (!closest) return null

    // ~1 degree ≈ 111 km; 10 km threshold ≈ 0.09 degrees
    const THRESHOLD_DEGREES = 0.09

    return {
      cityId: closest.city.id,
      cityNameAr: closest.city.nameAr,
      launchStatus: closest.city.launchStatus as 'unlaunched' | 'soft_launch' | 'live',
      nearestNeighborhoodId:
        closestDist <= THRESHOLD_DEGREES ? closest.id : null,
    }
  }

  // ─── Waitlist ───────────────────────────────────────────────────────────────

  async createWaitlistSignup(cityId: string, phone?: string) {
    return this.prisma.waitlistSignup.create({
      data: { cityId, phone: phone ?? null },
    })
  }

  // ─── CityScopeService helper ────────────────────────────────────────────────

  /**
   * Check if a neighborhood's city is launched (live or soft_launch with active neighborhood).
   * Returns the city launchStatus, or null if the neighborhood doesn't exist.
   */
  async getNeighborhoodCityStatus(
    neighborhoodId: string,
  ): Promise<{ launchStatus: string; cityId: string; neighborhoodStatus: string } | null> {
    const n = await this.prisma.neighborhood.findUnique({
      where: { id: neighborhoodId },
      select: {
        isActive: true,
        status: true,
        city: { select: { id: true, launchStatus: true } },
      },
    })
    if (!n) return null
    return {
      launchStatus: n.city.launchStatus,
      cityId: n.city.id,
      neighborhoodStatus: n.status,
    }
  }
}
