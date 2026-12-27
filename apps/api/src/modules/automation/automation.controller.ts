import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  exceptionsPageSchema,
  exceptionsQuerySchema,
  overviewSchema,
  resolutionSchema,
  type ExceptionsPage,
  type ExceptionsQuery,
  type Overview,
  type Profile,
} from '@alterwear/shared';
import { CurrentUser, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { AutomationService } from './automation.service.js';

@ApiTags('Автоматизація')
@ApiBearerAuth()
@RequireRole('manager')
@Controller('manager')
export class AutomationController {
  constructor(@Inject(AutomationService) private readonly automation: AutomationService) {}

  @Get('overview')
  @ApiOkResponse({ schema: openApi(overviewSchema) })
  overview(): Promise<Overview> {
    return this.automation.overview();
  }

  @Get('exceptions')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(exceptionsQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(exceptionsPageSchema) })
  exceptions(@Query(new ZodPipe(exceptionsQuerySchema)) query: ExceptionsQuery): Promise<ExceptionsPage> {
    return this.automation.exceptions(query);
  }

  @Post('exceptions/:id/resolve')
  @HttpCode(204)
  @ApiBody({ schema: openApi(resolutionSchema) })
  resolve(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(resolutionSchema)) { resolution }: { resolution: string },
  ): Promise<void> {
    return this.automation.resolve(user, id, resolution);
  }
}
