import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { FirebaseAuthGuard } from '../firebase-auth.guard'
import { FirebaseService } from '../../../firebase/firebase.service'
import { PrismaService } from '../../../prisma/prisma.service'

const mockFirebaseService = {
  verifyIdToken: jest.fn(),
}

const mockUserFindUnique = jest.fn()
const mockPrismaService = {
  user: { findUnique: mockUserFindUnique },
} as unknown as PrismaService

function createMockContext(
  authHeader?: string,
): ExecutionContext {
  const mockRequest = {
    headers: {
      authorization: authHeader,
    },
    user: undefined as unknown,
  }
  return {
    switchToHttp: () => ({
      getRequest: () => mockRequest,
    }),
  } as ExecutionContext
}

describe('FirebaseAuthGuard', () => {
  let guard: FirebaseAuthGuard

  beforeEach(() => {
    jest.clearAllMocks()
    guard = new FirebaseAuthGuard(
      mockFirebaseService as unknown as FirebaseService,
      mockPrismaService,
    )
    // Default: user is active
    mockUserFindUnique.mockResolvedValue({ accountStatus: 'active' })
  })

  it('should throw UnauthorizedException when no authorization header', async () => {
    const ctx = createMockContext(undefined)
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException)
  })

  it('should throw UnauthorizedException when authorization header is not Bearer', async () => {
    const ctx = createMockContext('Basic some-token')
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException)
  })

  it('should throw UnauthorizedException when token is invalid', async () => {
    mockFirebaseService.verifyIdToken.mockRejectedValue(new Error('Invalid token'))
    const ctx = createMockContext('Bearer invalid-token')
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException)
  })

  it('should set request.user and return true when token is valid', async () => {
    mockFirebaseService.verifyIdToken.mockResolvedValue({
      uid: 'user-123',
      role: 'customer',
      neighborhoodId: 'neighborhood-uuid',
    })

    const mockRequest = {
      headers: { authorization: 'Bearer valid-token' },
      user: undefined as unknown,
    }
    const ctx = {
      switchToHttp: () => ({ getRequest: () => mockRequest }),
    } as ExecutionContext

    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
    expect(mockRequest.user).toEqual({
      uid: 'user-123',
      role: 'customer',
      neighborhoodId: 'neighborhood-uuid',
    })
  })

  it('should throw UnauthorizedException with INVALID_TOKEN code', async () => {
    const ctx = createMockContext(undefined)
    try {
      await guard.canActivate(ctx)
      fail('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(UnauthorizedException)
      const response = (error as UnauthorizedException).getResponse() as Record<string, unknown>
      expect(response['code']).toBe('INVALID_TOKEN')
    }
  })

  // ─── Story 9.3 AC2: Suspended user rejection ────────────────────────────────

  it('throws ForbiddenException with ACCOUNT_SUSPENDED when user is suspended', async () => {
    mockFirebaseService.verifyIdToken.mockResolvedValue({
      uid: '+201099999999',
      role: 'customer',
      neighborhoodId: 'nbhd-001',
    })
    mockUserFindUnique.mockResolvedValue({ accountStatus: 'suspended' })

    const ctx = createMockContext('Bearer valid-token')
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('throws ForbiddenException with ACCOUNT_SUSPENDED code when suspended', async () => {
    mockFirebaseService.verifyIdToken.mockResolvedValue({
      uid: '+201099999999',
      role: 'customer',
      neighborhoodId: 'nbhd-001',
    })
    mockUserFindUnique.mockResolvedValue({ accountStatus: 'suspended' })

    const ctx = createMockContext('Bearer valid-token')
    try {
      await guard.canActivate(ctx)
      fail('Should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException)
      const response = (error as ForbiddenException).getResponse() as Record<string, unknown>
      expect(response['code']).toBe('ACCOUNT_SUSPENDED')
    }
  })

  it('allows access when user is active', async () => {
    mockFirebaseService.verifyIdToken.mockResolvedValue({
      uid: '+201099999999',
      role: 'customer',
      neighborhoodId: 'nbhd-001',
    })
    mockUserFindUnique.mockResolvedValue({ accountStatus: 'active' })

    const mockRequest = {
      headers: { authorization: 'Bearer valid-token' },
      user: undefined as unknown,
    }
    const ctx = {
      switchToHttp: () => ({ getRequest: () => mockRequest }),
    } as ExecutionContext

    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })

  it('allows access when user record is not found (new user flow)', async () => {
    mockFirebaseService.verifyIdToken.mockResolvedValue({
      uid: '+201099999999',
      role: 'customer',
      neighborhoodId: 'nbhd-001',
    })
    mockUserFindUnique.mockResolvedValue(null)

    const mockRequest = {
      headers: { authorization: 'Bearer valid-token' },
      user: undefined as unknown,
    }
    const ctx = {
      switchToHttp: () => ({ getRequest: () => mockRequest }),
    } as ExecutionContext

    const result = await guard.canActivate(ctx)
    expect(result).toBe(true)
  })
})
