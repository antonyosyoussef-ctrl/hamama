/**
 * PrismaService Unit Tests
 *
 * NOTE: Prisma client must be generated before running tests.
 * Run: npx prisma generate
 *
 * Tests verify NestJS lifecycle hooks call the correct Prisma methods.
 */

// Must mock @prisma/client BEFORE importing PrismaService
jest.mock('@prisma/client', () => {
  // Minimal PrismaClient mock — satisfies PrismaService's extends clause
  class PrismaClientMock {
    $connect = jest.fn().mockResolvedValue(undefined)
    $disconnect = jest.fn().mockResolvedValue(undefined)
  }
  return { PrismaClient: PrismaClientMock }
})

import { PrismaService } from '../prisma.service'

describe('PrismaService', () => {
  let service: PrismaService

  beforeEach(() => {
    service = new PrismaService()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  it('should expose onModuleInit lifecycle hook', () => {
    expect(typeof service.onModuleInit).toBe('function')
  })

  it('should expose onModuleDestroy lifecycle hook', () => {
    expect(typeof service.onModuleDestroy).toBe('function')
  })

  it('should call $connect on onModuleInit', async () => {
    const connectSpy = jest.spyOn(service, '$connect').mockResolvedValue()
    await service.onModuleInit()
    expect(connectSpy).toHaveBeenCalledTimes(1)
  })

  it('should call $disconnect on onModuleDestroy', async () => {
    const disconnectSpy = jest.spyOn(service, '$disconnect').mockResolvedValue()
    await service.onModuleDestroy()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)
  })
})
