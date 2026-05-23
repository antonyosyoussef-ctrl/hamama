/**
 * LiveStreamController — Story 14-3: Live Kitchen Streaming
 *
 * Routes (all under global prefix /api/v1):
 *   POST   /merchant/stream/start           — MerchantGuard: start a live stream
 *   PATCH  /merchant/stream/:id/end         — MerchantGuard: end an active stream
 *   PATCH  /merchant/stream/:id/save-recording — MerchantGuard: toggle save recording
 *   GET    /merchant/stream/history         — MerchantGuard: past broadcast history
 *   GET    /neighborhoods/:id/streams       — Public: active streams in neighborhood
 *   POST   /stream/:id/join                 — CustomerGuard: join stream as viewer
 *   POST   /stream/:id/leave                — CustomerGuard: leave stream
 */
import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { LiveStreamService } from './live-stream.service'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type {
  StartStreamResponse,
  JoinStreamResponse,
  NeighborhoodStreamsResponse,
  MerchantStreamHistoryResponse,
} from '@hamama/shared-types'

@Controller()
export class LiveStreamController {
  constructor(private readonly liveStreamService: LiveStreamService) {}

  /**
   * AC1: Merchant starts a live stream.
   * Returns Agora channel + short-lived publisher token.
   */
  @Post('merchant/stream/start')
  @UseGuards(MerchantGuard)
  async startStream(
    @Req() req: AuthenticatedRequest,
  ): Promise<StartStreamResponse> {
    return this.liveStreamService.startStream(req.user.uid)
  }

  /**
   * AC4: Merchant ends their live stream.
   */
  @Patch('merchant/stream/:id/end')
  @UseGuards(MerchantGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async endStream(
    @Param('id', ParseUUIDPipe) streamId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.liveStreamService.endStream(streamId, req.user.uid)
  }

  /**
   * AC6: Merchant toggles save-recording flag.
   */
  @Patch('merchant/stream/:id/save-recording')
  @UseGuards(MerchantGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateSaveRecording(
    @Param('id', ParseUUIDPipe) streamId: string,
    @Body() body: { saveRecording: boolean },
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    await this.liveStreamService.updateSaveRecording(streamId, req.user.uid, body.saveRecording)
  }

  /**
   * AC7: Merchant retrieves past broadcast history.
   */
  @Get('merchant/stream/history')
  @UseGuards(MerchantGuard)
  async getStreamHistory(
    @Req() req: AuthenticatedRequest,
  ): Promise<MerchantStreamHistoryResponse> {
    return this.liveStreamService.getMerchantStreamHistory(req.user.uid)
  }

  /**
   * AC2: Public endpoint — list active streams in a neighborhood.
   * Customer home screen polls every 15s to discover live merchants.
   */
  @Get('neighborhoods/:id/streams')
  async getNeighborhoodStreams(
    @Param('id', ParseUUIDPipe) neighborhoodId: string,
  ): Promise<NeighborhoodStreamsResponse> {
    return this.liveStreamService.getNeighborhoodStreams(neighborhoodId)
  }

  /**
   * AC3: Customer joins stream — generates subscriber Agora token, increments viewer count.
   */
  @Post('stream/:id/join')
  @UseGuards(CustomerGuard)
  async joinStream(
    @Param('id', ParseUUIDPipe) streamId: string,
  ): Promise<JoinStreamResponse> {
    return this.liveStreamService.joinStream(streamId)
  }

  /**
   * AC3/AC4: Customer leaves stream — decrements viewer count.
   */
  @Post('stream/:id/leave')
  @UseGuards(CustomerGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async leaveStream(
    @Param('id', ParseUUIDPipe) streamId: string,
  ): Promise<void> {
    await this.liveStreamService.leaveStream(streamId)
  }
}
