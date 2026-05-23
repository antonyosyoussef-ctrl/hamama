import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { FirebaseAuthGuard, type AuthenticatedRequest } from './firebase-auth.guard'
import { FirebaseService } from '../../firebase/firebase.service'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class CustomerGuard extends FirebaseAuthGuard implements CanActivate {
  constructor(firebaseService: FirebaseService, prisma: PrismaService) {
    super(firebaseService, prisma)
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context)

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (request.user.role !== 'customer') {
      throw new ForbiddenException({
        message: 'Forbidden',
        code: 'FORBIDDEN',
      })
    }
    return true
  }
}
