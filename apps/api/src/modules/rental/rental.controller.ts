import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  bookingSchema,
  managerBookingDetailsSchema,
  replacementDecisionSchema,
  replacementOptionSchema,
  replacementRequestSchema,
  returnRequestSchema,
  type Booking,
  type ManagerBookingDetails,
  type Profile,
  type ReplacementDecision,
  type ReplacementOption,
  type ReplacementRequest,
  type ReturnRequest,
} from '@alterwear/shared';
import { CurrentUser, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { BookingService } from '../booking/application/booking.service.js';
import { ManagerQueries } from './manager.queries.js';
import { RentalService } from './rental.service.js';

@ApiTags('Прокат')
@ApiBearerAuth()
@Controller()
export class RentalController {
  constructor(
    @Inject(RentalService) private readonly rental: RentalService,
    @Inject(ManagerQueries) private readonly queries: ManagerQueries,
    @Inject(BookingService) private readonly bookings: BookingService,
  ) {}

  @RequireRole('manager')
  @Post('bookings/:id/issue')
  @HttpCode(200)
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  @ApiConflictResponse({ description: 'Видавати рано, пізно або річ несправна' })
  async issue(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<ManagerBookingDetails> {
    await this.rental.issue(user, id);
    return this.queries.booking(id);
  }

  @RequireRole('manager')
  @Post('bookings/:id/return')
  @HttpCode(200)
  @ApiBody({ schema: openApi(returnRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  async acceptReturn(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(returnRequestSchema)) request: ReturnRequest,
  ): Promise<ManagerBookingDetails> {
    await this.rental.acceptReturn(user, id, request);
    return this.queries.booking(id);
  }

  @RequireRole('manager')
  @Get('bookings/:id/items/:itemId/replacements')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(replacementOptionSchema) } })
  replacementOptions(
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ): Promise<ReplacementOption[]> {
    return this.rental.replacementOptions(id, itemId);
  }

  @RequireRole('manager')
  @Post('bookings/:id/replacements')
  @HttpCode(200)
  @ApiBody({ schema: openApi(replacementRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  async propose(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(replacementRequestSchema)) request: ReplacementRequest,
  ): Promise<ManagerBookingDetails> {
    await this.rental.proposeReplacement(user, id, request);
    return this.queries.booking(id);
  }

  /** Клієнт погоджує або відхиляє заміну, менеджер може її відкликати. */
  @Patch('replacements/:id')
  @ApiBody({ schema: openApi(replacementDecisionSchema) })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  @ApiConflictResponse({ description: 'Річ уже зайняли або пропозиція не діє' })
  async decide(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(replacementDecisionSchema)) decision: ReplacementDecision,
  ): Promise<Booking> {
    return this.bookings.findOne(user, await this.rental.decideReplacement(user, id, decision));
  }
}
