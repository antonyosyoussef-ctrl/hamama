/**
 * CitiesService unit tests — Story 12.8: Multi-City Expansion Controls
 *
 * Tests:
 *   1. createCity — creates city, returns mapped response
 *   2. updateCity — updates status, throws NOT_FOUND when city is absent
 *   3. launchStatus transitions: unlaunched → soft_launch → live
 *   4. getCityByGps — returns city status + nearest neighborhood id
 *   5. assertNeighborhoodLaunched — throws CITY_NOT_LAUNCHED for unlaunched, passes for live/soft_launch
 *   6. registerWaitlist — creates signup, returns waitlistId
 *   7. createNeighborhoodInCity — adds neighborhood, throws NOT_FOUND for missing city
 */
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { CitiesService } from '../cities.service'
import type { CitiesRepository } from '../cities.repository'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeDbCity(overrides: Partial<ReturnType<typeof makeDbCity>> = {}) {
  return {
    id: 'city-1',
    nameAr: 'القاهرة الكبرى',
    nameEn: 'Greater Cairo',
    launchStatus: 'unlaunched' as 'unlaunched' | 'soft_launch' | 'live',
    launchedAt: null as Date | null,
    governorate: 'القاهرة',
    createdAt: new Date(),
    updatedAt: new Date(),
    neighborhoods: [] as Array<{ id: string; displayNameAr: string; isActive: boolean; cityId: string }>,
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CitiesService', () => {
  let service: CitiesService
  let repo: jest.Mocked<CitiesRepository>

  beforeEach(() => {
    repo = {
      createCity: jest.fn(),
      updateCity: jest.fn(),
      listCities: jest.fn(),
      findCityById: jest.fn(),
      createNeighborhoodInCity: jest.fn(),
      findCityByGps: jest.fn(),
      createWaitlistSignup: jest.fn(),
      getNeighborhoodCityStatus: jest.fn(),
    } as unknown as jest.Mocked<CitiesRepository>

    service = new CitiesService(repo)
  })

  // ─── 1. createCity ──────────────────────────────────────────────────────────

  describe('createCity()', () => {
    it('returns mapped city on success', async () => {
      const dbCity = makeDbCity()
      repo.createCity.mockResolvedValue(dbCity)

      const result = await service.createCity(
        { nameAr: 'القاهرة الكبرى', nameEn: 'Greater Cairo', governorate: 'القاهرة' },
        'admin-1',
      )

      expect(repo.createCity).toHaveBeenCalledWith(
        { nameAr: 'القاهرة الكبرى', nameEn: 'Greater Cairo', governorate: 'القاهرة' },
        'admin-1',
      )
      expect(result.data.id).toBe('city-1')
      expect(result.data.launchStatus).toBe('unlaunched')
    })

    it('throws VALIDATION_ERROR if nameAr is empty', async () => {
      await expect(
        service.createCity({ nameAr: '', nameEn: 'Cairo', governorate: 'القاهرة' }, 'admin-1'),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws VALIDATION_ERROR if nameEn is empty', async () => {
      await expect(
        service.createCity({ nameAr: 'القاهرة', nameEn: '  ', governorate: 'القاهرة' }, 'admin-1'),
      ).rejects.toThrow(BadRequestException)
    })
  })

  // ─── 2. updateCity ──────────────────────────────────────────────────────────

  describe('updateCity()', () => {
    it('returns updated city', async () => {
      const dbCity = makeDbCity({ launchStatus: 'soft_launch', launchedAt: null })
      repo.updateCity.mockResolvedValue(dbCity)

      const result = await service.updateCity('city-1', { launchStatus: 'soft_launch' }, 'admin-1')

      expect(result.data.launchStatus).toBe('soft_launch')
    })

    it('throws NotFoundException when city is not found', async () => {
      repo.updateCity.mockResolvedValue(null)

      await expect(
        service.updateCity('nonexistent', { launchStatus: 'live' }, 'admin-1'),
      ).rejects.toThrow(NotFoundException)
    })
  })

  // ─── 3. launchStatus transitions ────────────────────────────────────────────

  describe('launchStatus transitions', () => {
    it('city moves unlaunched → soft_launch → live', async () => {
      // Step 1: unlaunched → soft_launch
      const softLaunchCity = makeDbCity({ launchStatus: 'soft_launch' })
      repo.updateCity.mockResolvedValueOnce(softLaunchCity)

      const step1 = await service.updateCity('city-1', { launchStatus: 'soft_launch' }, 'admin-1')
      expect(step1.data.launchStatus).toBe('soft_launch')

      // Step 2: soft_launch → live
      const liveCity = makeDbCity({ launchStatus: 'live', launchedAt: new Date() })
      repo.updateCity.mockResolvedValueOnce(liveCity)

      const step2 = await service.updateCity('city-1', { launchStatus: 'live' }, 'admin-1')
      expect(step2.data.launchStatus).toBe('live')
      expect(step2.data.launchedAt).not.toBeNull()
    })
  })

  // ─── 4. getCityByGps ────────────────────────────────────────────────────────

  describe('getCityByGps()', () => {
    it('returns city launch status and nearest neighborhood id', async () => {
      repo.findCityByGps.mockResolvedValue({
        cityId: 'city-1',
        cityNameAr: 'القاهرة الكبرى',
        launchStatus: 'live',
        nearestNeighborhoodId: 'n-1',
      })

      const result = await service.getCityByGps(30.0444, 31.2357)

      expect(result.launchStatus).toBe('live')
      expect(result.nearestNeighborhoodId).toBe('n-1')
      expect(result.cityId).toBe('city-1')
    })

    it('returns unlaunched status when no city is nearby', async () => {
      repo.findCityByGps.mockResolvedValue(null)

      const result = await service.getCityByGps(25.0, 20.0)

      expect(result.launchStatus).toBe('unlaunched')
      expect(result.nearestNeighborhoodId).toBeNull()
      expect(result.cityId).toBe('')
    })

    it('throws BadRequestException for NaN coordinates', async () => {
      await expect(service.getCityByGps(NaN, 31.0)).rejects.toThrow(BadRequestException)
    })
  })

  // ─── 5. assertNeighborhoodLaunched ──────────────────────────────────────────

  describe('assertNeighborhoodLaunched()', () => {
    it('passes silently when launchStatus is live', async () => {
      repo.getNeighborhoodCityStatus.mockResolvedValue({
        launchStatus: 'live',
        cityId: 'city-1',
      })

      await expect(service.assertNeighborhoodLaunched('n-1')).resolves.toBeUndefined()
    })

    it('passes silently when launchStatus is soft_launch', async () => {
      repo.getNeighborhoodCityStatus.mockResolvedValue({
        launchStatus: 'soft_launch',
        cityId: 'city-1',
      })

      await expect(service.assertNeighborhoodLaunched('n-2')).resolves.toBeUndefined()
    })

    it('throws CITY_NOT_LAUNCHED when status is unlaunched', async () => {
      repo.getNeighborhoodCityStatus.mockResolvedValue({
        launchStatus: 'unlaunched',
        cityId: 'city-1',
      })

      await expect(service.assertNeighborhoodLaunched('n-3')).rejects.toThrow(BadRequestException)

      await service.assertNeighborhoodLaunched('n-3').catch((err: BadRequestException) => {
        expect((err.getResponse() as Record<string, string>)['code']).toBe('CITY_NOT_LAUNCHED')
      })
    })

    it('passes silently when neighborhood has no city (legacy data)', async () => {
      repo.getNeighborhoodCityStatus.mockResolvedValue(null)

      await expect(service.assertNeighborhoodLaunched('n-legacy')).resolves.toBeUndefined()
    })
  })

  // ─── 6. registerWaitlist ────────────────────────────────────────────────────

  describe('registerWaitlist()', () => {
    it('creates waitlist signup and returns waitlistId', async () => {
      repo.createWaitlistSignup.mockResolvedValue({
        id: 'ws-1',
        cityId: 'city-1',
        phone: '01012345678',
        createdAt: new Date(),
      })

      const result = await service.registerWaitlist({ cityId: 'city-1', phone: '01012345678' })

      expect(repo.createWaitlistSignup).toHaveBeenCalledWith('city-1', '01012345678')
      expect(result.waitlistId).toBe('ws-1')
    })

    it('throws VALIDATION_ERROR when cityId is missing', async () => {
      await expect(
        service.registerWaitlist({ cityId: '', phone: undefined }),
      ).rejects.toThrow(BadRequestException)
    })
  })

  // ─── 7. createNeighborhoodInCity ────────────────────────────────────────────

  describe('createNeighborhoodInCity()', () => {
    it('adds neighborhood to existing city', async () => {
      repo.findCityById.mockResolvedValue(makeDbCity())
      repo.createNeighborhoodInCity.mockResolvedValue({
        id: 'n-new',
        displayNameAr: 'المعادي',
        cityId: 'city-1',
        isActive: true,
        latitude: 29.96,
        longitude: 31.25,
        activeShopCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Parameters<typeof repo.createNeighborhoodInCity>[1] extends never
        ? never
        : { id: string; displayNameAr: string; cityId: string; isActive: boolean; latitude: number; longitude: number; activeShopCount: number; createdAt: Date; updatedAt: Date })

      const result = await service.createNeighborhoodInCity('city-1', {
        displayNameAr: 'المعادي',
        latitude: 29.96,
        longitude: 31.25,
      })

      expect(result.data.cityId).toBe('city-1')
      expect(result.data.displayNameAr).toBe('المعادي')
    })

    it('throws NotFoundException when city does not exist', async () => {
      repo.findCityById.mockResolvedValue(null)

      await expect(
        service.createNeighborhoodInCity('nonexistent', {
          displayNameAr: 'حي',
          latitude: 30,
          longitude: 31,
        }),
      ).rejects.toThrow(NotFoundException)
    })
  })
})
