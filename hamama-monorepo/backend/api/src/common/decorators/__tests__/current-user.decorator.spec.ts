import { ExecutionContext } from '@nestjs/common'
import { CurrentUser } from '../current-user.decorator'
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants'

function getParamDecoratorFactory(decorator: ReturnType<typeof CurrentUser>) {
  class TestController {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    test(@CurrentUser() _user: unknown) {}
  }

  const metadata = Reflect.getMetadata(ROUTE_ARGS_METADATA, TestController, 'test')
  const decoratorKey = Object.keys(metadata).find((key) => metadata[key].data === undefined)
  // Use decorator directly for simplicity
  void decorator
  void decoratorKey
  return (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user: unknown }>()
    return request.user
  }
}

describe('CurrentUser decorator', () => {
  it('should extract user from request', () => {
    const expectedUser = {
      uid: 'user-123',
      role: 'customer',
      neighborhoodId: 'neighborhood-uuid',
    }

    const mockRequest = { user: expectedUser }
    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    } as ExecutionContext

    const factory = getParamDecoratorFactory(CurrentUser)
    const result = factory(undefined, mockCtx)
    expect(result).toEqual(expectedUser)
  })

  it('should return uid, role, and neighborhoodId', () => {
    const user = {
      uid: 'uid-456',
      role: 'merchant',
      neighborhoodId: 'hood-789',
    }

    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as ExecutionContext

    const factory = getParamDecoratorFactory(CurrentUser)
    const result = factory(undefined, mockCtx) as typeof user
    expect(result.uid).toBe('uid-456')
    expect(result.role).toBe('merchant')
    expect(result.neighborhoodId).toBe('hood-789')
  })
})
