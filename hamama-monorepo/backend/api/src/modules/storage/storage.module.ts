import { Global, Module } from '@nestjs/common'
import { StorageService } from './storage.service'

/**
 * StorageModule — Story 2.3: Driver Identity Verification Upload
 *
 * Global module so StorageService can be injected into any module
 * without explicit imports (similar to FirebaseModule pattern).
 */
@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
