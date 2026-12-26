import { Body, Controller, Get, Headers, HttpCode, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  bookingRequestSchema,
  bookingSchema,
  bookingStatusChangeSchema,
  familyBookingRequestSchema,
  familyBookingSchema,
  quoteSchema,
  type Booking,
  type BookingRequest,
  type BookingStatusChange,
  type FamilyBooking,
  type FamilyBookingRequest,
  type Profile,
  type Quote,
} from '@alterwear/shared';
import { z } from 'zod';
import { CurrentUser, Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { BookingService } from './application/booking.service.js';

const idempotencyKeySchema = z.uuid('Потрібен заголовок Idempotency-Key у форматі UUID');

@ApiTags('Сімейні замовлення')
@ApiBearerAuth()
@Controller('family-bookings')
export class FamilyBookingController {
  constructor(@Inject(BookingService) private readonly bookings: BookingService) {}

  /** Резервує костюми для всієї родини в одній транзакції. */
  @Post()
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID, однаковий для повторів одного запиту' })
  @ApiBody({ schema: openApi(familyBookingRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(familyBookingSchema) })
  @ApiConflictResponse({ description: 'Хоча б один костюм зайнятий' })
  hold(
    @CurrentUser() user: Profile,
    @Headers('idempotency-key') key: string,
    @Body(new ZodPipe(familyBookingRequestSchema)) request: FamilyBookingRequest,
  ): Promise<FamilyBooking> {
    return this.bookings.holdFamily(user, request, new ZodPipe(idempotencyKeySchema).transform(key));
  }

  @Get(':id')
  @ApiOkResponse({ schema: openApi(familyBookingSchema) })
  one(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<FamilyBooking> {
    return this.bookings.findFamily(user, id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOkResponse({ schema: openApi(familyBookingSchema) })
  confirm(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<FamilyBooking> {
    return this.bookings.confirmFamily(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOkResponse({ schema: openApi(familyBookingSchema) })
  cancel(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<FamilyBooking> {
    return this.bookings.cancelFamily(user, id);
  }
}

@ApiTags('Бронювання')
@ApiBearerAuth()
@Controller('bookings')
export class BookingController {
  constructor(@Inject(BookingService) private readonly bookings: BookingService) {}

  /** Ціна й доступність без резервування. */
  @Public()
  @Post('quote')
  @HttpCode(200)
  @ApiBody({ schema: openApi(bookingRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(quoteSchema) })
  quote(@Body(new ZodPipe(bookingRequestSchema)) request: BookingRequest): Promise<Quote> {
    return this.bookings.quote(request);
  }

  @Post()
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID, однаковий для повторів одного запиту' })
  @ApiBody({ schema: openApi(bookingRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  @ApiConflictResponse({ description: 'Комплект зайнятий' })
  hold(
    @CurrentUser() user: Profile,
    @Headers('idempotency-key') key: string,
    @Body(new ZodPipe(bookingRequestSchema)) request: BookingRequest,
  ): Promise<Booking> {
    return this.bookings.hold(user, request, new ZodPipe(idempotencyKeySchema).transform(key));
  }

  @Get()
  @ApiOkResponse({ schema: { type: 'array', items: openApi(bookingSchema) } })
  mine(@CurrentUser() user: Profile): Promise<Booking[]> {
    return this.bookings.findMine(user);
  }

  @Get(':id')
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  one(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<Booking> {
    return this.bookings.findOne(user, id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  @ApiConflictResponse({ description: 'Час резерву минув або річ стала недоступною' })
  confirm(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<Booking> {
    return this.bookings.confirmHold(user, id);
  }

  @Patch(':id/status')
  @ApiBody({ schema: openApi(bookingStatusChangeSchema, 'input') })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  setStatus(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(bookingStatusChangeSchema)) { status, reason }: BookingStatusChange,
  ): Promise<Booking> {
    return this.bookings.setStatus(user, id, status, reason);
  }
}
