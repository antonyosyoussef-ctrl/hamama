/**
 * EncryptionModule — Story 15-2: PII AES-256 Encryption at Rest
 *
 * Global NestJS module that provides EncryptionService to all modules.
 * Import this BEFORE PrismaModule in AppModule to ensure EncryptionService
 * is available when PrismaService registers the PII middleware.
 */

import { Global, Module } from '@nestjs/common'
import { EncryptionService } from './encryption.service'

@Global()
@Module({
  providers: [EncryptionService],
  exports: [EncryptionService],
})
export class EncryptionModule {}
