/**
 * ProductsController — Story 3.3 AC5, Story 3.4 AC2/AC3, Story 3.5 AC2/AC4
 *
 * Routes (all under global prefix /api/v1):
 *   GET /api/v1/products/popular?neighborhoodId=X&limit=10
 *   GET /api/v1/products/search?q=X&neighborhoodId=X&limit=30
 *   GET /api/v1/products/by-category?category=X&neighborhoodId=X&limit=30
 *
 * Protected by CustomerGuard — requires Firebase ID token with role=customer.
 */
import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { ProductsService } from './products.service'
import { PopularProductsQueryDto } from './dto/popular-products-query.dto'
import { SearchProductsQueryDto } from './dto/search-products-query.dto'
import { CategoryProductsQueryDto } from './dto/category-products-query.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'

@Controller('products')
@UseGuards(CustomerGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * GET /api/v1/products/popular
   *
   * Returns popular products for a neighborhood.
   * MVP: sorted by newest available products (true popularity ranking deferred).
   */
  @Get('popular')
  async getPopular(@Query() query: PopularProductsQueryDto) {
    const result = await this.productsService.getPopular(
      query.neighborhoodId,
      query.limit ?? 10,
    )
    return { data: result }
  }

  /**
   * GET /api/v1/products/search — Story 3.4
   *
   * Searches products by name within a neighborhood.
   * Uses ILIKE (case-insensitive contains) for MVP.
   */
  @Get('search')
  async search(@Query() query: SearchProductsQueryDto) {
    const result = await this.productsService.search(
      query.neighborhoodId,
      query.q,
      query.limit ?? 30,
    )
    return { data: result }
  }

  /**
   * GET /api/v1/products/by-category — Story 3.5
   *
   * Returns products for a specific category within a neighborhood.
   * Filtered by availability and active merchants.
   */
  @Get('by-category')
  async getByCategory(@Query() query: CategoryProductsQueryDto) {
    const result = await this.productsService.getByCategory(
      query.neighborhoodId,
      query.category,
      query.limit ?? 30,
    )
    return { data: result }
  }
}
