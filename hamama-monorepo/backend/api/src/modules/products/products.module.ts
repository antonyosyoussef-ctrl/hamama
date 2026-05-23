/**
 * ProductsModule — Story 3.3/3.4/3.5: Product discovery endpoints
 *
 * Provides:
 *   GET /api/v1/products/popular      — popular products by neighborhood
 *   GET /api/v1/products/search       — search products by name
 *   GET /api/v1/products/by-category  — products by category
 */
import { Module } from '@nestjs/common'
import { ProductsController } from './products.controller'
import { MerchantProductsController } from './merchant-products.controller'
import { AdminMerchantProductsController } from './admin-merchant-products.controller'
import { ProductsService } from './products.service'
import { ProductsRepository } from './products.repository'
import { PrismaModule } from '../../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [ProductsController, MerchantProductsController, AdminMerchantProductsController],
  providers: [ProductsService, ProductsRepository],
  exports: [ProductsService],
})
export class ProductsModule {}
