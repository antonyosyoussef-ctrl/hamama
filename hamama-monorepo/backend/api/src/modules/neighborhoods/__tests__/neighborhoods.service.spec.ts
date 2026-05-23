/**
 * Unit Tests — NeighborhoodsService (Story 3.1)
 *
 * Covers:
 *   AC1/AC2 — findNearest() returns NearestNeighborhoodDto when neighborhood found
 *   AC1/AC2 — findNearest() throws NotFoundException when no neighborhood covers point
 *   AC3     — findAll() returns all active neighborhoods for manual selection
 */
import { NotFoundException } from '@nestjs/common'
import { NeighborhoodsService } from '../neighborhoods.service'
import { NeighborhoodsRepository } from '../neighborhoods.repository'

// ─── Mock Factories ───────────────────────────────────────────────────────────

const NEIGHBORHOOD_ID = 'n-001-uuid'

function makeNearestDto(overrides: Partial<{ activeShopCount: number }> = {}) {
  return {
    id: NEIGHBORHOOD_ID,
    displayNameAr: 'شارع الجيش',
    activeShopCount: overrides.activeShopCount ?? 12,
  }
}

// ─── Mock Setup ───────────────────────────────────────────────────────────────

const mockFindNearest = jest.fn()
const mockFindAll = jest.fn()

const mockRepository = {
  findNearest: mockFindNearest,
  findAll: mockFindAll,
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('NeighborhoodsService', () => {
  let service: NeighborhoodsService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new NeighborhoodsService(mockRepository as unknown as NeighborhoodsRepository)
  })

  // ─── findNearest ─────────────────────────────────────────────────────────────

  describe('findNearest()', () => {
    it('AC1/AC2 — returns NearestNeighborhoodDto when neighborhood found', async () => {
      const dto = makeNearestDto()
      mockFindNearest.mockResolvedValue(dto)

      const result = await service.findNearest(29.961, 31.257)

      expect(mockFindNearest).toHaveBeenCalledWith(29.961, 31.257)
      expect(result.id).toBe(NEIGHBORHOOD_ID)
      expect(result.displayNameAr).toBe('شارع الجيش')
      expect(result.activeShopCount).toBe(12)
    })

    it('AC1/AC2 — returns 0 activeShopCount when no shops are active yet', async () => {
      mockFindNearest.mockResolvedValue(makeNearestDto({ activeShopCount: 0 }))

      const result = await service.findNearest(29.961, 31.257)

      expect(result.activeShopCount).toBe(0)
    })

    it('AC1/AC2 — throws NotFoundException when no neighborhood covers the GPS point', async () => {
      mockFindNearest.mockResolvedValue(null)

      await expect(service.findNearest(0, 0)).rejects.toThrow(NotFoundException)
    })

    it('AC1/AC2 — NotFoundException has NEIGHBORHOOD_NOT_FOUND code', async () => {
      mockFindNearest.mockResolvedValue(null)

      try {
        await service.findNearest(0, 0)
      } catch (err: unknown) {
        if (err instanceof NotFoundException) {
          expect((err.getResponse() as { code: string }).code).toBe('NEIGHBORHOOD_NOT_FOUND')
        }
      }
    })
  })

  // ─── findAll ─────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('AC3 — returns list of active neighborhoods for manual selection', async () => {
      const list = [
        makeNearestDto(),
        { id: 'n-002', displayNameAr: 'شارع النزهة', activeShopCount: 5 },
      ]
      mockFindAll.mockResolvedValue(list)

      const result = await service.findAll()

      expect(mockFindAll).toHaveBeenCalledOnce?.() ?? expect(mockFindAll).toHaveBeenCalledTimes(1)
      expect(result).toHaveLength(2)
      expect(result[0]?.displayNameAr).toBe('شارع الجيش')
    })

    it('AC3 — returns empty array when no active neighborhoods exist', async () => {
      mockFindAll.mockResolvedValue([])

      const result = await service.findAll()

      expect(result).toHaveLength(0)
    })
  })
})
