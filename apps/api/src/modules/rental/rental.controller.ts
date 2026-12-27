import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  alternativeOfferSchema,
  bookingSchema,
  clientRequestDecisionSchema,
  costumeCardSchema,
  extensionOptionsSchema,
  issueRequestSchema,
  managerBookingDetailsSchema,
  newClientRequestSchema,
  replacementDecisionSchema,
  replacementOptionSchema,
  replacementRequestSchema,
  returnRequestSchema,
  settleRentSchema,
  type AlternativeOffer,
  type Booking,
  type ClientRequestDecision,
  type CostumeCard,
  type ExtensionOptions,
  type IssueRequest,
  type ManagerBookingDetails,
  type NewClientRequest,
  type PaymentMethod,
  type Profile,
  type ReplacementDecision,
  type ReplacementOption,
  type ReplacementRequest,
  type ReturnRequest,
} from '@alterwear/shared';
import { CurrentUser, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { BookingService } from '../booking/application/booking.service.js';
import { AlternativesService } from './alternatives.service.js';
import { ClientRequestsService } from './client-requests.service.js';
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
    @Inject(ClientRequestsService) private readonly requests: ClientRequestsService,
    @Inject(AlternativesService) private readonly alternatives: AlternativesService,
  ) {}

  @RequireRole('manager')
  @Post('bookings/:id/issue')
  @HttpCode(200)
  @ApiBody({ schema: openApi(issueRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  @ApiConflictResponse({ description: 'Видавати рано, пізно або річ несправна' })
  async issue(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(issueRequestSchema)) request: IssueRequest,
  ): Promise<ManagerBookingDetails> {
    await this.rental.issue(user, id, request);
    return this.queries.booking(id);
  }

  @RequireRole('manager')
  @Post('bookings/:id/payments')
  @HttpCode(200)
  @ApiBody({ schema: openApi(settleRentSchema) })
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  async settleRent(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(settleRentSchema)) { method }: { method: PaymentMethod },
  ): Promise<ManagerBookingDetails> {
    await this.rental.settleRent(user, id, method);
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

  /** Вільні речі на заміну. Клієнт бачить лише сумісні й лише для своєї броні. */
  @Get('bookings/:id/items/:itemId/replacements')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(replacementOptionSchema) } })
  replacementOptions(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ): Promise<ReplacementOption[]> {
    return this.rental.replacementOptions(user, id, itemId);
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

  /** Інші костюми, вільні на дати броні. */
  @RequireRole('manager')
  @Get('bookings/:id/alternatives')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(costumeCardSchema) } })
  listAlternatives(@Param('id', ParseIntPipe) id: number): Promise<CostumeCard[]> {
    return this.alternatives.list(id);
  }

  @RequireRole('manager')
  @Post('bookings/:id/alternatives')
  @HttpCode(204)
  @ApiBody({ schema: openApi(alternativeOfferSchema) })
  @ApiConflictResponse({ description: 'Костюм уже зайнятий або бронь завершено' })
  offerAlternative(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(alternativeOfferSchema)) { costumeId }: AlternativeOffer,
  ): Promise<void> {
    return this.alternatives.offer(user, id, costumeId);
  }

  /** До яких днів можна продовжити оренду та скільки це коштує. */
  @Get('bookings/:id/extension')
  @ApiOkResponse({ schema: openApi(extensionOptionsSchema) })
  extensionOptions(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<ExtensionOptions> {
    return this.requests.extensionOptions(user, id);
  }

  /** Клієнт просить продовжити оренду або замінити річ. */
  @Post('bookings/:id/requests')
  @HttpCode(200)
  @ApiBody({ schema: openApi(newClientRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  async createRequest(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(newClientRequestSchema)) request: NewClientRequest,
  ): Promise<Booking> {
    await this.requests.create(user, id, request);
    return this.bookings.findOne(user, id);
  }

  @Patch('requests/:id')
  @ApiBody({ schema: openApi(clientRequestDecisionSchema, 'input') })
  @ApiOkResponse({ schema: openApi(bookingSchema) })
  async decideRequest(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(clientRequestDecisionSchema)) decision: ClientRequestDecision,
  ): Promise<Booking> {
    return this.bookings.findOne(user, await this.requests.decide(user, id, decision));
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
    const bookingId = await this.rental.decideReplacement(user, id, decision);
    // Бронь могла чекати саме на цю заміну.
    await this.bookings.recheckPending(bookingId);
    return this.bookings.findOne(user, bookingId);
  }
}
