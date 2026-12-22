import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  availabilityQuerySchema,
  availabilitySchema,
  periodCheckRequestSchema,
  periodCheckSchema,
  type Availability,
  type AvailabilityQuery,
  type PeriodCheck,
  type PeriodCheckRequest,
} from '@alterwear/shared';
import { Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { AvailabilityService } from './availability.service.js';

@ApiTags('Доступність')
@Public()
@Controller()
export class InventoryController {
  constructor(@Inject(AvailabilityService) private readonly availability: AvailabilityService) {}

  /** Стан кожного дня для вибраного розміру й комплектації. */
  @Get('costumes/:id/availability')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(availabilityQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(availabilitySchema) })
  calendar(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodPipe(availabilityQuerySchema)) query: AvailabilityQuery,
  ): Promise<Availability> {
    return this.availability.calendar(id, query);
  }

  /** Стан вибраного періоду, найближчі дати та альтернативи. */
  @Post('availability/check')
  @HttpCode(200)
  @ApiBody({ schema: openApi(periodCheckRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(periodCheckSchema) })
  check(@Body(new ZodPipe(periodCheckRequestSchema)) request: PeriodCheckRequest): Promise<PeriodCheck> {
    return this.availability.check(request);
  }
}
