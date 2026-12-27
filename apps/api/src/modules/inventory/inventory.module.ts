import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { AvailabilityService } from './availability.service.js';
import { InventoryController } from './inventory.controller.js';

@Module({ imports: [CatalogModule], controllers: [InventoryController], providers: [AvailabilityService] })
export class InventoryModule {}
