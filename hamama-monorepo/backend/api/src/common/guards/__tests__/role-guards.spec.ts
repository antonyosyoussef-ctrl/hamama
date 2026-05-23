import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { CustomerGuard } from '../customer.guard'
import { MerchantGuard } from '../merchant.guard'
import { DriverGuard } from '../driver.guard'
import { AdminGuard } from '../admin.guard'
import { FirebaseService } from '../../../firebase/firebase.service'
import { PrismaService } from '../../../prisma/prisma.service'

const mockFirebaseService = {
  verifyIdToken: jest.fn(),
}

const mockPrismaService = {
  user: {
    findUnique: jest.fn().mockResolvedValue(null), // not suspended by default
  },
  merchant: {
    findFirst: jest.fn(),
  },
}

function createMockContextWithRole(role: string): ExecutionContext {
  const mockRequest = {
    headers: { authorization: 'Bearer valid-token' },
    user: undefined as unknown,
  }

  mockFirebaseService.verifyIdToken.mockResolvedValue({
    uid: 'user-123',
    role,
    neighborhoodId: 'neighborhood-uuid',
  })

  return {
    switchToHttp: () => ({ getRequest: () => mockRequest }),
  } as ExecutionContext
}

describe('CustomerGuard', () => {
  let guard: CustomerGuard

  beforeEach(() => {
    jest.clearAllMocks()
    mockPrismaService.user.findUnique.mockResolvedValue(null)
    guard = new CustomerGuard(mockFirebaseService as unknown as FirebaseService, mockPrismaService as unknown as PrismaService)
  })

  it('should allow access for customer role', async () => {
    const ctx = createMockContextWithRole('customer')
    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })

  it('should throw ForbiddenException for merchant role', async () => {
    const ctx = createMockContextWithRole('merchant')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('should throw ForbiddenException for driver role', async () => {
    const ctx = createMockContextWithRole('driver')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('should throw ForbiddenException with FORBIDDEN code', async () => {
    const ctx = createMockContextWithRole('admin')
    try {
      await guard.canActivate(ctx)
      throw new Error('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException)
      const response = (error as ForbiddenException).getResponse() as Record<string, unknown>
      expect(response['code']).toBe('FORBIDDEN')
    }
  })

  it('should throw UnauthorizedException when no token', async () => {
    mockFirebaseService.verifyIdToken.mockRejectedValue(new Error('No token'))
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {}, user: undefined }),
      }),
    } as ExecutionContext
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException)
  })
})

describe('MerchantGuard', () => {
  let guard: MerchantGuard

  beforeEach(() => {
    jest.clearAllMocks()
    mockPrismaService.user.findUnique.mockResolvedValue(null)
    // Default: merchant is active
    mockPrismaService.merchant.findFirst.mockResolvedValue({ isActive: true })
    guard = new MerchantGuard(
      mockFirebaseService as unknown as FirebaseService,
      mockPrismaService as unknown as PrismaService,
    )
  })

  it('should allow access for active merchant role', async () => {
    const ctx = createMockContextWithRole('merchant')
    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })

  it('should throw ForbiddenException for customer role', async () => {
    const ctx = createMockContextWithRole('customer')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('should throw ForbiddenException with MERCHANT_INACTIVE code when is_active=false', async () => {
    mockPrismaService.merchant.findFirst.mockResolvedValue({ isActive: false })
    const ctx = createMockContextWithRole('merchant')
    try {
      await guard.canActivate(ctx)
      throw new Error('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException)
      const response = (error as ForbiddenException).getResponse() as Record<string, unknown>
      expect(response['code']).toBe('MERCHANT_INACTIVE')
    }
  })

  it('should throw ForbiddenException with MERCHANT_INACTIVE code when merchant not found', async () => {
    mockPrismaService.merchant.findFirst.mockResolvedValue(null)
    const ctx = createMockContextWithRole('merchant')
    try {
      await guard.canActivate(ctx)
      throw new Error('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException)
      const response = (error as ForbiddenException).getResponse() as Record<string, unknown>
      expect(response['code']).toBe('MERCHANT_INACTIVE')
    }
  })
})

describe('DriverGuard', () => {
  let guard: DriverGuard

  beforeEach(() => {
    jest.clearAllMocks()
    mockPrismaService.user.findUnique.mockResolvedValue(null)
    guard = new DriverGuard(mockFirebaseService as unknown as FirebaseService, mockPrismaService as unknown as PrismaService)
  })

  it('should allow access for driver role', async () => {
    const ctx = createMockContextWithRole('driver')
    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })

  it('should throw ForbiddenException for non-driver role', async () => {
    const ctx = createMockContextWithRole('customer')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })
})

describe('AdminGuard', () => {
  let guard: AdminGuard

  beforeEach(() => {
    jest.clearAllMocks()
    mockPrismaService.user.findUnique.mockResolvedValue(null)
    guard = new AdminGuard(mockFirebaseService as unknown as FirebaseService, mockPrismaService as unknown as PrismaService)
  })

  it('should allow access for admin role', async () => {
    const ctx = createMockContextWithRole('admin')
    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })

  it('should throw ForbiddenException for non-admin role', async () => {
    const ctx = createMockContextWithRole('driver')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })
})
