import { Module } from '@nestjs/common';
import { BookingModule } from '../booking/booking.module.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

@Module({ imports: [BookingModule], controllers: [ReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
