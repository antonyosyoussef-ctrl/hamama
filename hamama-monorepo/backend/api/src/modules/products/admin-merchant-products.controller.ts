/**
 * AdminMerchantProductsController — Story 15-2: Admin Manages Merchant Products
 *
 * Routes (all under global prefix /api/v1):
 *   GET    /admin/merchants/:merchantId/products
 *   POST   /admin/merchants/:merchantId/products
 *   PATCH  /admin/merchants/:merchantId/products/:productId
 *   DELETE /admin/merchants/:merchantId/products/:productId
 *   PATCH  /admin/merchants/:merchantId/products/:productId/availability
 *
 * Protected by AdminGuard — requires admin service token.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ProductsService } from './products.service'
import { ProductsRepository } from './products.repository'
import { PrismaService } from '../../prisma/prisma.service'
import { AdminGuard } from '../../common/guards/admin.guard'
import { CreateMerchantProductDto } from './dto/create-merchant-product.dto'
import { UpdateMerchantProductDto } from './dto/update-merchant-product.dto'
import { UpdateProductAvailabilityDto } from './dto/update-product-availability.dto'

@Controller('admin/merchants/:merchantId/products')
@UseGuards(AdminGuard)
export class AdminMerchantProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly productsRepository: ProductsRepository,
    private readonly prisma: PrismaService,
  ) {}

  /** GET /admin/merchants/:merchantId/products — list all products for a merchant */
  @Get()
  async listProducts(@Param('merchantId', new ParseUUIDPipe()) merchantId: string) {
    await this.assertMerchantExists(merchantId)
    const products = await this.productsRepository.findMerchantInventory(merchantId)
    return { data: { products, total: products.length } }
  }

  /** POST /admin/merchants/:merchantId/products — add a product on behalf of a merchant */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createProduct(
    @Param('merchantId', new ParseUUIDPipe()) merchantId: string,
    @Body() dto: CreateMerchantProductDto,
  ) {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, neighborhoodId: true },
    })
    if (!merchant) throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })

    const product = await this.productsRepository.createProduct({
      merchantId: merchant.id,
      neighborhoodId: merchant.neighborhoodId,
      name: dto.name,
      price: dto.price,
      category: dto.category,
      photoUrl: dto.photoUrl,
    })
    return { data: product }
  }

  /** PATCH /admin/merchants/:merchantId/products/:productId — edit name/price/category/photo */
  @Patch(':productId')
  @HttpCode(HttpStatus.OK)
  async updateProduct(
    @Param('merchantId', new ParseUUIDPipe()) merchantId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateMerchantProductDto,
  ) {
    await this.assertProductBelongsToMerchant(productId, merchantId)
    const product = await this.productsRepository.updateProduct(productId, {
      name: dto.name,
      price: dto.price,
      category: dto.category,
      photoUrl: dto.photoUrl,
    })
    return { data: product }
  }

  /** PATCH /admin/merchants/:merchantId/products/:productId/availability */
  @Patch(':productId/availability')
  @HttpCode(HttpStatus.OK)
  async updateAvailability(
    @Param('merchantId', new ParseUUIDPipe()) merchantId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateProductAvailabilityDto,
  ) {
    await this.assertProductBelongsToMerchant(productId, merchantId)
    const updated = await this.productsRepository.updateProductAvailability(productId, dto.isAvailable)
    return { data: { productId: updated.id, isAvailable: updated.isAvailable } }
  }

  /** DELETE /admin/merchants/:merchantId/products/:productId */
  @Delete(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProduct(
    @Param('merchantId', new ParseUUIDPipe()) merchantId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    await this.assertProductBelongsToMerchant(productId, merchantId)
    await this.productsRepository.deleteProduct(productId)
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private async assertMerchantExists(merchantId: string) {
    const exists = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true },
    })
    if (!exists) throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })
  }

  private async assertProductBelongsToMerchant(productId: string, merchantId: string) {
    const product = await this.productsRepository.findProductOwner(productId)
    if (!product) throw new NotFoundException({ message: 'المنتج غير موجود', code: 'PRODUCT_NOT_FOUND' })
    if (product.merchantId !== merchantId)
      throw new NotFoundException({ message: 'المنتج غير موجود', code: 'PRODUCT_NOT_FOUND' })
  }
}
