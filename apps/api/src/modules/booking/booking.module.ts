import { Module } from '@nestjs/common';
import { BOOKING_STORE } from './application/booking.ports.js';
import { BookingService } from './application/booking.service.js';
import { BookingController } from './booking.controller.js';
import { HoldExpiryJob } from './infrastructure/hold-expiry.job.js';
import { PostgresBookingStore } from './infrastructure/postgres-booking.store.js';

@Module({
  controllers: [BookingController],
  providers: [BookingService, HoldExpiryJob, { provide: BOOKING_STORE, useClass: PostgresBookingStore }],
  exports: [BookingService],
})
export class BookingModule {}
