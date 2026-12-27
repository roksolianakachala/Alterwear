import { Body, Controller, Get, Inject, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  analyticsQuerySchema,
  analyticsSchema,
  calendarSchema,
  cashSchema,
  inventoryItemSchema,
  inventoryPageSchema,
  inventoryQuerySchema,
  itemConditionChangeSchema,
  itemLabelsSchema,
  managerBookingDetailsSchema,
  managerBookingsPageSchema,
  managerBookingsQuerySchema,
  monthSchema,
  type Analytics,
  type Calendar,
  type Cash,
  type InventoryItem,
  type InventoryPage,
  type InventoryQuery,
  type ItemConditionChange,
  type KitItem,
  type ManagerBookingDetails,
  type ManagerBookingsPage,
  type ManagerBookingsQuery,
  type Profile,
} from '@alterwear/shared';
import { CurrentUser, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { ManagerQueries } from './manager.queries.js';

@ApiTags('Кабінет менеджера')
@ApiBearerAuth()
@RequireRole('manager')
@Controller('manager')
export class ManagerController {
  constructor(@Inject(ManagerQueries) private readonly queries: ManagerQueries) {}

  @Get('bookings')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(managerBookingsQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(managerBookingsPageSchema) })
  bookings(@Query(new ZodPipe(managerBookingsQuerySchema)) query: ManagerBookingsQuery): Promise<ManagerBookingsPage> {
    return this.queries.bookings(query);
  }

  @Get('bookings/:id')
  @ApiOkResponse({ schema: openApi(managerBookingDetailsSchema) })
  booking(@Param('id', ParseIntPipe) id: number): Promise<ManagerBookingDetails> {
    return this.queries.booking(id);
  }

  @Get('items')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(inventoryQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(inventoryPageSchema) })
  items(@Query(new ZodPipe(inventoryQuerySchema)) query: InventoryQuery): Promise<InventoryPage> {
    return this.queries.items(query);
  }

  @Get('labels')
  @ApiOkResponse({ schema: openApi(itemLabelsSchema) })
  labels(): Promise<KitItem[]> {
    return this.queries.labels();
  }

  @Get('calendar')
  @ApiQuery({ name: 'month', example: '2027-03' })
  @ApiOkResponse({ schema: openApi(calendarSchema) })
  calendar(@Query(new ZodPipe(monthSchema)) { month }: { month: string }): Promise<Calendar> {
    return this.queries.calendar(month);
  }

  @Get('cash')
  @ApiQuery({ name: 'month', example: '2027-03' })
  @ApiOkResponse({ schema: openApi(cashSchema) })
  cash(@Query(new ZodPipe(monthSchema)) { month }: { month: string }): Promise<Cash> {
    return this.queries.cash(month);
  }

  @Patch('items/:id')
  @ApiBody({ schema: openApi(itemConditionChangeSchema) })
  @ApiOkResponse({ schema: openApi(inventoryItemSchema) })
  setCondition(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(itemConditionChangeSchema)) change: ItemConditionChange,
  ): Promise<InventoryItem> {
    return this.queries.setCondition(user, id, change);
  }

  @Get('analytics')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(analyticsQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(analyticsSchema) })
  analytics(@Query(new ZodPipe(analyticsQuerySchema)) { months }: { months: number }): Promise<Analytics> {
    return this.queries.analytics(months);
  }
}
