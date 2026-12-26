import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  accountExportSchema,
  audienceQuerySchema,
  measurementsSchemaFor,
  rawMeasurements,
  type AudienceQuery,
  profileSchema,
  profileUpdateSchema,
  type AccountExport,
  type Measurements,
  type Profile,
  type ProfileUpdate,
} from '@alterwear/shared';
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

  @Patch()
  @ApiBody({ schema: openApi(profileUpdateSchema, 'input') })
  @ApiOkResponse({ schema: openApi(profileSchema) })
  update(@CurrentUser() user: Profile, @Body(new ZodPipe(profileUpdateSchema)) body: ProfileUpdate): Promise<Profile> {
    return this.customers.updateProfile(user.id, body);
  }

  @Get('export')
  @ApiOkResponse({ schema: openApi(accountExportSchema) })
  export(@CurrentUser() user: Profile): Promise<AccountExport> {
    return this.customers.export(user);
  }

  @Delete()
  @HttpCode(204)
  deleteAccount(@CurrentUser() user: Profile): Promise<void> {
    return this.customers.deleteAccount(user);
  }

  @Get('measurements')
  @ApiOkResponse({ schema: openApi(z.object({ measurements: rawMeasurements.nullable() })) })
  async measurements(
    @CurrentUser() user: Profile,
    @Query(new ZodPipe(audienceQuerySchema)) { audience }: AudienceQuery,
  ): Promise<{ measurements: Measurements | null }> {
    return { measurements: await this.customers.getMeasurements(user.id, audience) };
  }

  @Put('measurements')
  @ApiBody({ schema: openApi(rawMeasurements) })
  async save(
    @CurrentUser() user: Profile,
    @Query(new ZodPipe(audienceQuerySchema)) { audience }: AudienceQuery,
    @Body() raw: unknown,
  ): Promise<{ measurements: Measurements }> {
    // Межі мірок залежать від віку, тому схему вибираємо тут.
    const body = new ZodPipe(measurementsSchemaFor(audience)).transform(raw);
    return { measurements: await this.customers.saveMeasurements(user.id, audience, body) };
  }

  @Delete('measurements')
  @HttpCode(204)
  remove(@CurrentUser() user: Profile, @Query(new ZodPipe(audienceQuerySchema)) { audience }: AudienceQuery): Promise<void> {
    return this.customers.deleteMeasurements(user.id, audience);
  }
}
