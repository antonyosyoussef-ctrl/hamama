import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { ParseVoiceOrderDto } from './dto/parse-voice-order.dto'
import { VoiceOrdersService } from './voice-orders.service'

@Controller('voice-orders')
@UseGuards(CustomerGuard)
export class VoiceOrdersController {
  constructor(private readonly voiceOrdersService: VoiceOrdersService) {}

  /**
   * AC2/AC3: Parse Arabic voice transcript into product candidates.
   * POST /api/v1/voice-orders/parse
   * Body: { transcript, neighborhoodId }
   */
  @Post('parse')
  async parse(@Body() body: ParseVoiceOrderDto) {
    const data = await this.voiceOrdersService.parseTranscript(
      body.transcript,
      body.neighborhoodId,
    )
    return { data }
  }
}
