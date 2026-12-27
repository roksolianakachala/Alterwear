import { Module } from '@nestjs/common';
import { BOOKING_STORE } from './application/booking.ports.js';
import { BookingService } from './application/booking.service.js';
import { BookingController, FamilyBookingController } from './booking.controller.js';
import { PostgresBookingStore } from './infrastructure/postgres-booking.store.js';

@Module({
  controllers: [BookingController, FamilyBookingController],
  providers: [BookingService, { provide: BOOKING_STORE, useClass: PostgresBookingStore }],
  exports: [BookingService],
})
export class BookingModule {}
