/**
 * CitiesService — Story 12.8: Multi-City Expansion Controls
 *
 * Provides:
 *   createCity()                — admin create city + audit log
 *   updateCity()                — admin update (e.g. launchStatus change) + audit log
 *   listCities()                — admin list all cities
 *   getCityById()               — admin get city with neighborhoods
 *   createNeighborhoodInCity()  — admin create neighborhood inside city
 *   getCityByGps()              — public: city + launchStatus + nearest neighborhood
 *   registerWaitlist()          — public: sign up for pre-launch city waitlist
 *   checkNeighborhoodLaunched() — internal: assert neighborhood's city is launched
 */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { CitiesRepository } from './cities.repository'
import type {
  CreateCityRequest,
  UpdateCityRequest,
  CreateNeighborhoodInCityRequest,
  City,
  CityByGpsResponse,
  CityListResponse,
  WaitlistSignupRequest,
  WaitlistSignupResponse,
} from '@hamama/shared-types'

@Injectable()
export class CitiesService {
  constructor(private readonly repo: CitiesRepository) {}

  // ─── Admin: city management ─────────────────────────────────────────────────

  async createCity(dto: CreateCityRequest, adminId: string): Promise<{ data: City }> {
    if (!dto.nameAr?.trim()) {
      throw new BadRequestException({ message: 'الاسم بالعربية مطلوب', code: 'VALIDATION_ERROR' })
    }
    if (!dto.nameEn?.trim()) {
      throw new BadRequestException({ message: 'الاسم بالإنجليزية مطلوب', code: 'VALIDATION_ERROR' })
    }
    const city = await this.repo.createCity(dto, adminId)
    return { data: this.mapCity(city) }
  }

  async updateCity(
    cityId: string,
    dto: UpdateCityRequest,
    adminId: string,
  ): Promise<{ data: City }> {
    const city = await this.repo.updateCity(cityId, dto, adminId)
    if (!city) {
      throw new NotFoundException({ message: 'المدينة غير موجودة', code: 'CITY_NOT_FOUND' })
    }
    return { data: this.mapCity(city) }
  }

  async listCities(): Promise<{ data: CityListResponse }> {
    const cities = await this.repo.listCities()
    return {
      data: {
        cities: cities.map(this.mapCity),
        total: cities.length,
      },
    }
  }

  async getCityById(cityId: string): Promise<{ data: City & { neighborhoods: { id: string; displayNameAr: string; isActive: boolean }[] } }> {
    const city = await this.repo.findCityById(cityId)
    if (!city) {
      throw new NotFoundException({ message: 'المدينة غير موجودة', code: 'CITY_NOT_FOUND' })
    }
    return {
      data: {
        ...this.mapCity(city),
        neighborhoods: city.neighborhoods,
      },
    }
  }

  async createNeighborhoodInCity(
    cityId: string,
    dto: CreateNeighborhoodInCityRequest,
  ): Promise<{ data: { id: string; displayNameAr: string; cityId: string } }> {
    const city = await this.repo.findCityById(cityId)
    if (!city) {
      throw new NotFoundException({ message: 'المدينة غير موجودة', code: 'CITY_NOT_FOUND' })
    }
    const n = await this.repo.createNeighborhoodInCity(cityId, dto)
    return { data: { id: n.id, displayNameAr: n.displayNameAr, cityId: n.cityId } }
  }

  // ─── Public: GPS lookup ─────────────────────────────────────────────────────

  async getCityByGps(lat: number, lng: number): Promise<CityByGpsResponse> {
    if (isNaN(lat) || isNaN(lng)) {
      throw new BadRequestException({ message: 'إحداثيات غير صالحة', code: 'INVALID_GPS' })
    }
    const result = await this.repo.findCityByGps(lat, lng)
    if (!result) {
      // Return unlaunched state so app shows waitlist
      return {
        cityId: '',
        cityNameAr: '',
        launchStatus: 'unlaunched',
        nearestNeighborhoodId: null,
      }
    }
    return result
  }

  // ─── Public: waitlist ───────────────────────────────────────────────────────

  async registerWaitlist(dto: WaitlistSignupRequest): Promise<WaitlistSignupResponse> {
    if (!dto.cityId) {
      throw new BadRequestException({ message: 'cityId مطلوب', code: 'VALIDATION_ERROR' })
    }
    const signup = await this.repo.createWaitlistSignup(dto.cityId, dto.phone)
    return {
      waitlistId: signup.id,
      message: 'تم تسجيلك في قائمة الانتظار، سنُخبرك عند الإطلاق',
    }
  }

  // ─── Internal: launch enforcement ──────────────────────────────────────────

  /**
   * Used by CityScopeService (imported by orders, etc.).
   * Throws 400 CITY_NOT_LAUNCHED if the neighborhood's city is not live/soft_launch.
   * Throws 400 NEIGHBORHOOD_NOT_ACTIVE if the neighborhood status is not 'active' (Story 15-6).
   */
  async assertNeighborhoodLaunched(neighborhoodId: string): Promise<void> {
    const status = await this.repo.getNeighborhoodCityStatus(neighborhoodId)
    if (!status) return // if neighborhood doesn't exist, let the caller handle it
    if (status.launchStatus !== 'live' && status.launchStatus !== 'soft_launch') {
      throw new BadRequestException({
        message: 'الخدمة غير متاحة في مدينتك بعد',
        code: 'CITY_NOT_LAUNCHED',
      })
    }
    if (status.neighborhoodStatus !== 'active') {
      throw new BadRequestException({
        message: 'الحي غير مفعل بعد',
        code: 'NEIGHBORHOOD_NOT_ACTIVE',
      })
    }
  }

  // ─── Mapper ─────────────────────────────────────────────────────────────────

  private mapCity(c: {
    id: string
    nameAr: string
    nameEn: string
    launchStatus: string
    launchedAt: Date | null
    governorate: string
    createdAt: Date
    updatedAt: Date
  }): City {
    return {
      id: c.id,
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      launchStatus: c.launchStatus as City['launchStatus'],
      launchedAt: c.launchedAt?.toISOString() ?? null,
      governorate: c.governorate,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }
  }
}
