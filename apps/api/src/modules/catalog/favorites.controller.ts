import { Controller, Delete, Get, HttpCode, Inject, Param, ParseIntPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { costumeCardSchema, type CostumeCard, type Profile } from '@alterwear/shared';
import { CurrentUser } from '../../auth/decorators.js';
import { openApi } from '../../common/zod.js';
import { CatalogService } from './catalog.service.js';

@ApiTags('Обране')
@ApiBearerAuth()
@Controller('me/favorites')
export class FavoritesController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get()
  @ApiOkResponse({ schema: { type: 'array', items: openApi(costumeCardSchema) } })
  list(@CurrentUser() user: Profile): Promise<CostumeCard[]> {
    return this.catalog.favorites(user.id);
  }

  @Put(':costumeId')
  @HttpCode(204)
  add(@CurrentUser() user: Profile, @Param('costumeId', ParseIntPipe) costumeId: number): Promise<void> {
    return this.catalog.addFavorite(user.id, costumeId);
  }

  @Delete(':costumeId')
  @HttpCode(204)
  remove(@CurrentUser() user: Profile, @Param('costumeId', ParseIntPipe) costumeId: number): Promise<void> {
    return this.catalog.removeFavorite(user.id, costumeId);
  }
}
