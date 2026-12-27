import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  matchingRequestSchema,
  matchingResultSchema,
  type MatchingRequest,
  type MatchingResult,
} from '@alterwear/shared';
import { Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { MatchingService } from './matching.service.js';

@ApiTags('Підбір образу')
@Public()
@Controller('matching')
export class MatchingController {
  constructor(@Inject(MatchingService) private readonly matching: MatchingService) {}

  /** POST, бо мірки не мають потрапляти в адресу й журнали. */
  @Post()
  @HttpCode(200)
  @ApiBody({ schema: openApi(matchingRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(matchingResultSchema) })
  match(@Body(new ZodPipe(matchingRequestSchema)) request: MatchingRequest): Promise<MatchingResult> {
    return this.matching.match(request);
  }
}
