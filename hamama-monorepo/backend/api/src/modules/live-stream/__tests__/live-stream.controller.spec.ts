/**
 * LiveStreamController Tests — Story 14-3: Live Kitchen Streaming
 *
 * Tests:
 * - GET /neighborhoods/:id/streams returns only live sessions
 * - POST /merchant/stream/start returns streamId and agoraToken
 * - PATCH /merchant/stream/:id/end returns 204
 */
import { Test, TestingModule } from '@nestjs/testing'
import { CanActivate, ExecutionContext } from '@nestjs/common'
import { LiveStreamController } from '../live-stream.controller'
import { LiveStreamService } from '../live-stream.service'
import { MerchantGuard } from '../../../common/guards/merchant.guard'
import { CustomerGuard } from '../../../common/guards/customer.guard'
import type { StartStreamResponse, NeighborhoodStreamsResponse } from '@hamama/shared-types'

jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  ScheduleModule: { forFeature: jest.fn(), forRoot: jest.fn() },
}))

class AllowGuard implements CanActivate {
  canActivate(_ctx: ExecutionContext) { return true }
}

const NEIGHBORHOOD_ID = 'nb-uuid-1'
const STREAM_ID = 'stream-uuid-1'
const MERCHANT_USER_ID = 'user-merchant-1'

describe('LiveStreamController', () => {
  let controller: LiveStreamController
  let service: jest.Mocked<LiveStreamService>

  const mockStartResponse: StartStreamResponse = {
    streamId: STREAM_ID,
    agoraChannelId: `hamama-stream-${STREAM_ID}`,
    agoraToken: 'stub-publisher-token',
    appId: 'dev-app-id',
  }

  const mockStreamsResponse: NeighborhoodStreamsResponse = {
    streams: [
      {
        merchantId: 'merchant-1',
        merchantName: 'مطبخ الأم',
        streamId: STREAM_ID,
        viewerCount: 5,
      },
    ],
  }

  beforeEach(async () => {
    const mockService = {
      startStream: jest.fn(),
      endStream: jest.fn(),
      getNeighborhoodStreams: jest.fn(),
      joinStream: jest.fn(),
      leaveStream: jest.fn(),
      getMerchantStreamHistory: jest.fn(),
      updateSaveRecording: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      controllers: [LiveStreamController],
      providers: [{ provide: LiveStreamService, useValue: mockService }],
    })
      .overrideGuard(MerchantGuard).useClass(AllowGuard)
      .overrideGuard(CustomerGuard).useClass(AllowGuard)
      .compile()

    controller = module.get(LiveStreamController)
    service = module.get(LiveStreamService) as jest.Mocked<LiveStreamService>
  })

  describe('GET /neighborhoods/:id/streams', () => {
    it('returns only live sessions for the neighborhood', async () => {
      jest.spyOn(service, 'getNeighborhoodStreams').mockResolvedValue(mockStreamsResponse)

      const result = await controller.getNeighborhoodStreams(NEIGHBORHOOD_ID)

      expect(service.getNeighborhoodStreams).toHaveBeenCalledWith(NEIGHBORHOOD_ID)
      expect(result.streams).toHaveLength(1)
      expect(result.streams[0]?.merchantName).toBe('مطبخ الأم')
    })

    it('returns empty streams array when no active streams', async () => {
      jest.spyOn(service, 'getNeighborhoodStreams').mockResolvedValue({ streams: [] })

      const result = await controller.getNeighborhoodStreams(NEIGHBORHOOD_ID)

      expect(result.streams).toHaveLength(0)
    })
  })

  describe('POST /merchant/stream/start', () => {
    it('starts stream and returns stream response', async () => {
      jest.spyOn(service, 'startStream').mockResolvedValue(mockStartResponse)

      const req = { user: { uid: MERCHANT_USER_ID } } as never
      const result = await controller.startStream(req)

      expect(service.startStream).toHaveBeenCalledWith(MERCHANT_USER_ID)
      expect(result.streamId).toBe(STREAM_ID)
      expect(result.agoraToken).toBeTruthy()
    })
  })

  describe('PATCH /merchant/stream/:id/end', () => {
    it('ends stream and returns void', async () => {
      jest.spyOn(service, 'endStream').mockResolvedValue()

      const req = { user: { uid: MERCHANT_USER_ID } } as never
      await controller.endStream(STREAM_ID, req)

      expect(service.endStream).toHaveBeenCalledWith(STREAM_ID, MERCHANT_USER_ID)
    })
  })
})
