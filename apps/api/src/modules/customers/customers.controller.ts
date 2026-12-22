import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { measurementsSchema, profileSchema, type Measurements, type Profile } from '@alterwear/shared';
import { z } from 'zod';
import { CurrentUser } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { CustomersService } from './customers.service.js';

@ApiTags('Клієнт')
@ApiBearerAuth()
@Controller('me')
export class CustomersController {
  constructor(@Inject(CustomersService) private readonly customers: CustomersService) {}

  @Get()
  @ApiOkResponse({ schema: openApi(profileSchema) })
  me(@CurrentUser() user: Profile): Profile {
    return user;
  }

  @Get('measurements')
  @ApiOkResponse({ schema: openApi(z.object({ measurements: measurementsSchema.nullable() })) })
  async measurements(@CurrentUser() user: Profile): Promise<{ measurements: Measurements | null }> {
    return { measurements: await this.customers.getMeasurements(user.id) };
  }

  @Put('measurements')
  @ApiBody({ schema: openApi(measurementsSchema) })
  async save(
    @CurrentUser() user: Profile,
    @Body(new ZodPipe(measurementsSchema)) body: Measurements,
  ): Promise<{ measurements: Measurements }> {
    return { measurements: await this.customers.saveMeasurements(user.id, body) };
  }
}
