import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ProductsService } from './products.service'
import { UpdateProductAvailabilityDto } from './dto/update-product-availability.dto'
import { CreateMerchantProductDto } from './dto/create-merchant-product.dto'
import { UpdateMerchantProductDto } from './dto/update-merchant-product.dto'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

@Controller('merchant/products')
@UseGuards(MerchantGuard)
export class MerchantProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async getInventory(@Req() req: AuthenticatedRequest) {
    return this.productsService.getMerchantInventory(req.user.uid)
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createProduct(
    @Body() dto: CreateMerchantProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const product = await this.productsService.createMerchantProduct(req.user.uid, {
      name: dto.name,
      price: dto.price,
      category: dto.category,
      photoUrl: dto.photoUrl,
    })
    return { data: product }
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async updateProduct(
    @Param('id', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateMerchantProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const product = await this.productsService.updateMerchantProduct(req.user.uid, productId, {
      name: dto.name,
      price: dto.price,
      category: dto.category,
      photoUrl: dto.photoUrl,
    })
    return { data: product }
  }

  @Patch(':id/availability')
  @HttpCode(HttpStatus.OK)
  async updateAvailability(
    @Param('id', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateProductAvailabilityDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.productsService.updateMerchantProductAvailability(
      req.user.uid,
      productId,
      dto.isAvailable,
    )
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProduct(
    @Param('id', new ParseUUIDPipe()) productId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.productsService.deleteMerchantProduct(req.user.uid, productId)
  }
}
