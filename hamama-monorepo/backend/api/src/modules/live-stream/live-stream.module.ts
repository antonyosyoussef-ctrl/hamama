import { Module } from '@nestjs/common'
import { LiveStreamController } from './live-stream.controller'
import { LiveStreamService } from './live-stream.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { RedisModule } from '../redis/redis.module'
import { FirebaseModule } from '../../firebase/firebase.module'

/**
 * LiveStreamModule — Story 14-3: Live Kitchen Streaming
 *
 * Provides:
 *   POST   /api/v1/merchant/stream/start           — start a live stream
 *   PATCH  /api/v1/merchant/stream/:id/end         — end a stream
 *   PATCH  /api/v1/merchant/stream/:id/save-recording — toggle save recording
 *   GET    /api/v1/merchant/stream/history         — past broadcasts
 *   GET    /api/v1/neighborhoods/:id/streams       — discover active streams
 *   POST   /api/v1/stream/:id/join                 — join as viewer
 *   POST   /api/v1/stream/:id/leave                — leave stream
 *
 * Exports LiveStreamService so OrdersModule can increment totalOrdersDuringStream.
 */
@Module({
  imports: [PrismaModule, RedisModule, FirebaseModule],
  controllers: [LiveStreamController],
  providers: [LiveStreamService],
  exports: [LiveStreamService],
})
export class LiveStreamModule {}
