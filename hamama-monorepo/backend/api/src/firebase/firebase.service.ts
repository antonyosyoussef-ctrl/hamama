import { Injectable, OnModuleInit, Logger } from '@nestjs/common'
import * as admin from 'firebase-admin'
import { type DecodedIdToken } from 'firebase-admin/auth'

export interface FirebaseDecodedToken extends DecodedIdToken {
  role?: string
  neighborhoodId?: string
}

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name)

  onModuleInit(): void {
    if (admin.apps.length > 0) {
      return
    }

    const projectId = process.env['FIREBASE_PROJECT_ID']
    const clientEmail = process.env['FIREBASE_CLIENT_EMAIL']
    const privateKey = process.env['FIREBASE_PRIVATE_KEY']?.replace(/\\n/g, '\n')

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.warn(
        'Firebase credentials not configured. Firebase Auth will be unavailable. ' +
          'Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY env vars.',
      )
      return
    }

    const storageBucket = process.env['FIREBASE_STORAGE_BUCKET']

    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      storageBucket,
    })

    this.logger.log('Firebase Admin SDK initialized successfully')
  }

  async verifyIdToken(token: string): Promise<FirebaseDecodedToken> {
    return admin.auth().verifyIdToken(token)
  }

  /**
   * Story 9.3 AC2: Revoke all refresh tokens for a user identified by their
   * Firebase UID. Existing ID tokens remain valid until they expire (≤ 1 hour),
   * but the guard will reject them via DB status check.
   */
  async revokeRefreshTokens(uid: string): Promise<void> {
    await admin.auth().revokeRefreshTokens(uid)
  }
}
