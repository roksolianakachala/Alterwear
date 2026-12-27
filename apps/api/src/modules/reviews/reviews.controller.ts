import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Patch, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  bookingSchema,
  moderatedReviewSchema,
  moderationQuerySchema,
  moderationSchema,
  reviewRequestSchema,
  reviewSchema,
  type Booking,
  type ModeratedReview,
  type Moderation,
  type ModerationQuery,
  type Profile,
  type Review,
  type ReviewRequest,
} from '@alterwear/shared';
import { CurrentUser, Public, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { BookingService } from '../booking/application/booking.service.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('Відгуки')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(
    @Inject(ReviewsService) private readonly reviews: ReviewsService,
    @Inject(BookingService) private readonly bookings: BookingService,
  ) {}

  @Public()
  @Get('costumes/:id/reviews')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(reviewSchema) } })
  ofCostume(@Param('id', ParseIntPipe) id: number): Promise<Review[]> {
    return this.reviews.ofCostume(id);
  }

  @Put('bookings/:id/review')
  @ApiBody({ schema: openApi(reviewRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  @ApiConflictResponse({ description: 'Костюм ще не повернули' })
  async save(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(reviewRequestSchema)) review: ReviewRequest,
  ): Promise<Booking> {
    await this.reviews.save(user, id, review);
    return this.bookings.findOne(user, id);
  }

  @RequireRole('manager')
  @Get('manager/reviews')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(moderatedReviewSchema) } })
  forModeration(@Query(new ZodPipe(moderationQuerySchema)) { status }: ModerationQuery): Promise<ModeratedReview[]> {
    return this.reviews.forModeration(status);
  }

  @RequireRole('manager')
  @Patch('manager/reviews/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(moderationSchema) })
  moderate(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(moderationSchema)) moderation: Moderation,
  ): Promise<void> {
    return this.reviews.moderate(user, id, moderation);
  }
}
