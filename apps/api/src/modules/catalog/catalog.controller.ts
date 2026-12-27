import { Controller, Get, Inject, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  catalogPageSchema,
  catalogQuerySchema,
  costumeDetailsSchema,
  themeSchema,
  type CatalogPage,
  type CatalogQuery,
  type CostumeDetails,
  type Theme,
} from '@alterwear/shared';
import { Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { CatalogService } from './catalog.service.js';

@ApiTags('Каталог')
@Public()
@Controller()
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get('costumes')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(catalogQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(catalogPageSchema) })
  search(@Query(new ZodPipe(catalogQuerySchema)) query: CatalogQuery): Promise<CatalogPage> {
    return this.catalog.search(query);
  }

  @Get('costumes/:id')
  @ApiOkResponse({ schema: openApi(costumeDetailsSchema) })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseIntPipe) id: number): Promise<CostumeDetails> {
    return this.catalog.findOne(id);
  }

  /** Кольори речей, які є в комплектах. */
  @Get('colors')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'string' } } })
  colors(): Promise<string[]> {
    return this.catalog.colors();
  }

  @Get('themes')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(themeSchema) } })
  themes(): Promise<Theme[]> {
    return this.catalog.themes();
  }
}
