/**
 * NearestNeighborhoodDto — Story 3.1 AC1/AC2
 * Response shape for GET /api/v1/neighborhoods/nearest
 */
export interface NearestNeighborhoodDto {
  id: string
  displayNameAr: string
  activeShopCount: number
}
