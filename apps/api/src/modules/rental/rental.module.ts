import { Module } from '@nestjs/common';
import { BookingModule } from '../booking/booking.module.js';
import { ClientRequestsService } from './client-requests.service.js';
import { ManagerController } from './manager.controller.js';
import { ManagerQueries } from './manager.queries.js';
import { RentalController } from './rental.controller.js';
import { RentalService } from './rental.service.js';

@Module({
  imports: [BookingModule],
  controllers: [RentalController, ManagerController],
  providers: [RentalService, ClientRequestsService, ManagerQueries],
})
export class RentalModule {}
