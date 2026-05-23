// Story 12.8: Multi-City Expansion Controls

export type CityLaunchStatus = 'unlaunched' | 'soft_launch' | 'live'

export interface City {
  id: string
  nameAr: string
  nameEn: string
  launchStatus: CityLaunchStatus
  launchedAt: string | null
  governorate: string
  createdAt: string
  updatedAt: string
}

/** Returned by the public GET /cities/by-gps endpoint. */
export interface CityByGpsResponse {
  cityId: string
  cityNameAr: string
  launchStatus: CityLaunchStatus
  nearestNeighborhoodId: string | null
}

/** Discriminated union for city/neighborhood-scoped report filters. */
export type ReportScope =
  | { scope: 'platform' }
  | { scope: 'city'; cityId: string }
  | { scope: 'neighborhood'; neighborhoodId: string }

export interface CreateCityRequest {
  nameAr: string
  nameEn: string
  governorate: string
}

export interface UpdateCityRequest {
  nameAr?: string
  nameEn?: string
  governorate?: string
  launchStatus?: CityLaunchStatus
}

/** Create a neighborhood inside a city (admin only). */
export interface CreateNeighborhoodInCityRequest {
  name: string
  displayNameAr: string
  centerLat: number
  centerLng: number
  radiusKm?: number
}

export interface CityListResponse {
  cities: City[]
  total: number
}

/** Pre-launch waitlist signup — stored in WaitlistSignup table. */
export interface WaitlistSignupRequest {
  phone?: string
  cityId: string
}

export interface WaitlistSignupResponse {
  waitlistId: string
  message: string
}
