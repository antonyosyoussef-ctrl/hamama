import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { ListRecipesDto } from './dto/list-recipes.dto'
import { MapRecipeDto } from './dto/map-recipe.dto'
import { RecipesService } from './recipes.service'

@Controller('recipes')
@UseGuards(CustomerGuard)
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  /**
   * AC1: List active recipes with estimated total price.
   * GET /api/v1/recipes?neighborhoodId=<uuid>
   */
  @Get()
  async listRecipes(@Query() query: ListRecipesDto) {
    const data = await this.recipesService.listRecipes(query.neighborhoodId)
    return { data }
  }

  /**
   * AC2/AC3: Map recipe ingredients to available neighborhood products.
   * POST /api/v1/recipes/:id/map
   */
  @Post(':id/map')
  async mapRecipe(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MapRecipeDto,
  ) {
    const data = await this.recipesService.mapRecipe(id, body.neighborhoodId)
    return { data }
  }
}
