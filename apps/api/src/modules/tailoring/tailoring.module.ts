import { Module } from '@nestjs/common';
import { BookingModule } from '../booking/booking.module.js';
import { TailoringController } from './tailoring.controller.js';
import { TailoringService } from './tailoring.service.js';

@Module({
  imports: [BookingModule],
  controllers: [TailoringController],
  providers: [TailoringService],
  exports: [TailoringService],
})
export class TailoringModule {}
