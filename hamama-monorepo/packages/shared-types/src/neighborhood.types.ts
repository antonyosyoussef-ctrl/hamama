export interface Neighborhood {
  id: string
  name: string
  displayNameAr: string
  centerLat: number
  centerLng: number
  radiusKm: number
  neighborhoodId: string  // self-reference for multi-tenancy
  isActive: boolean
  cityId: string          // Story 12.8: FK to City
  createdAt: string       // ISO 8601
}

export interface NearestNeighborhoodDto {
  id: string
  displayNameAr: string
  activeShopCount: number
}

export interface SaveAddressPayload {
  lat: number
  lng: number
  neighborhoodId: string
  label?: string
  isDefault: boolean
}
