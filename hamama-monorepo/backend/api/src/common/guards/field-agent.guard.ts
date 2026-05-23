import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { FirebaseAuthGuard, type AuthenticatedRequest } from './firebase-auth.guard'
import { FirebaseService } from '../../firebase/firebase.service'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * FieldAgentGuard — Story 5.1: Field Agent Merchant Onboarding Flow
 *
 * Extends FirebaseAuthGuard to additionally enforce role === 'field_agent'.
 * Used on all /field-agent/* routes.
 */
@Injectable()
export class FieldAgentGuard extends FirebaseAuthGuard implements CanActivate {
  constructor(firebaseService: FirebaseService, prisma: PrismaService) {
    super(firebaseService, prisma)
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context)

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (request.user.role !== 'field_agent') {
      throw new ForbiddenException({
        message: 'Forbidden',
        code: 'FORBIDDEN',
      })
    }
    return true
  }
}
