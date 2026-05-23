import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { RecommendationsQueryDto } from './dto/recommendations-query.dto'
import { RecommendationsService } from './recommendations.service'

@Controller('recommendations')
@UseGuards(CustomerGuard)
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Get('products')
  async getProductRecommendations(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecommendationsQueryDto,
  ) {
    const data = await this.recommendationsService.getProductRecommendations(
      req.user.uid,
      query.neighborhoodId,
      query.limit ?? 10,
    )
    return { data }
  }
}