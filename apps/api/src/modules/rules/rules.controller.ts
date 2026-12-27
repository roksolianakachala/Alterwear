import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { rentalRulesSchema, type Profile, type RentalRules } from '@alterwear/shared';
import { CurrentUser, Public, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { RulesService } from './rules.service.js';

@ApiTags('Правила прокату')
@Controller()
export class RulesController {
  constructor(@Inject(RulesService) private readonly rules: RulesService) {}

  /** Умови прокату однакові для всіх, тому їх бачить і гість. */
  @Public()
  @Get('rules')
  @ApiOkResponse({ schema: openApi(rentalRulesSchema) })
  current(): Promise<RentalRules> {
    return this.rules.current();
  }

  @ApiBearerAuth()
  @RequireRole('admin')
  @Put('admin/business-rules')
  @ApiBody({ schema: openApi(rentalRulesSchema) })
  @ApiOkResponse({ schema: openApi(rentalRulesSchema) })
  save(@CurrentUser() user: Profile, @Body(new ZodPipe(rentalRulesSchema)) body: RentalRules): Promise<RentalRules> {
    return this.rules.save(user, body);
  }
}
