import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { FavoritesController } from './favorites.controller.js';

@Module({ controllers: [CatalogController, FavoritesController], providers: [CatalogService], exports: [CatalogService] })
export class CatalogModule {}
