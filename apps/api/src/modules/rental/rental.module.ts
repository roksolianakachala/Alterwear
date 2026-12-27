import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { BookingModule } from '../booking/booking.module.js';
import { AlternativesService } from './alternatives.service.js';
import { ClientRequestsService } from './client-requests.service.js';
import { ManagerController } from './manager.controller.js';
import { ManagerQueries } from './manager.queries.js';
import { RentalController } from './rental.controller.js';
import { RentalService } from './rental.service.js';

@Module({
  imports: [BookingModule, CatalogModule],
  controllers: [RentalController, ManagerController],
  providers: [RentalService, ClientRequestsService, ManagerQueries, AlternativesService],
})
export class RentalModule {}
