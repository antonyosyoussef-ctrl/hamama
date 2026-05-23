import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { type Request } from 'express'
import { FirebaseService, type FirebaseDecodedToken } from '../../firebase/firebase.service'
import { PrismaService } from '../../prisma/prisma.service'
import { parseLocalDevToken } from '../local-auth'

export interface AuthenticatedRequest extends Request {
  user: {
    uid: string
    role: string
    neighborhoodId: string
  }
}

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = this.extractBearerToken(request)

    if (!token) {
      throw new UnauthorizedException({
        message: 'Unauthorized',
        code: 'INVALID_TOKEN',
      })
    }

    let decoded: FirebaseDecodedToken
    const localToken = parseLocalDevToken(token)
    if (localToken) {
      decoded = localToken as FirebaseDecodedToken
    } else {
      try {
        decoded = await this.firebaseService.verifyIdToken(token)
      } catch {
        throw new UnauthorizedException({
          message: 'Unauthorized',
          code: 'INVALID_TOKEN',
        })
      }
    }

    // Story 9.3 AC2: Reject suspended users even if their Firebase token is still valid
    const user = await this.prisma.user.findUnique({
      where: { id: decoded.uid },
      select: { accountStatus: true },
    })
    if (user?.accountStatus === 'suspended') {
      throw new ForbiddenException({
        message: 'Account suspended',
        code: 'ACCOUNT_SUSPENDED',
      })
    }

    request.user = {
      uid: decoded.uid,
      role: decoded.role ?? '',
      neighborhoodId: decoded.neighborhoodId ?? '',
    }

    return true
  }

  private extractBearerToken(request: Request): string | null {
    const authorization = request.headers['authorization']
    if (!authorization || !authorization.startsWith('Bearer ')) {
      return null
    }
    return authorization.slice(7)
  }
}
