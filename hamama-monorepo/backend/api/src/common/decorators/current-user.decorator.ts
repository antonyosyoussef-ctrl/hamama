import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { type AuthenticatedRequest } from '../guards/firebase-auth.guard'

export interface CurrentUserPayload {
  uid: string
  role: string
  neighborhoodId: string
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUserPayload => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>()
    return request.user
  },
)
