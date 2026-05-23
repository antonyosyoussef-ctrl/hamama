import { Global, Module } from '@nestjs/common'
import { FcmService } from './fcm.service'

/**
 * FcmModule — Story 2.4
 * Global module so FcmService can be injected anywhere without re-importing.
 */
@Global()
@Module({
  providers: [FcmService],
  exports: [FcmService],
})
export class FcmModule {}
