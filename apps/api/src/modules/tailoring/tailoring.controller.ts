import { Body, Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  tailoringAnswerSchema,
  tailoringOfferSchema,
  tailoringOrderSchema,
  tailoringReasonSchema,
  tailoringRequestSchema,
  tailoringStageSchema,
  tailoringStartSchema,
  tailoringTermsSchema,
  type Profile,
  type TailoringOffer,
  type TailoringOrder,
  type TailoringRequest,
  type TailoringStage,
  type TailoringStart,
  type TailoringTerms,
} from '@alterwear/shared';
import { CurrentUser, Public, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { TailoringService } from './tailoring.service.js';

@ApiTags('Пошиття')
@ApiBearerAuth()
@Controller()
export class TailoringController {
  constructor(@Inject(TailoringService) private readonly tailoring: TailoringService) {}

  @Public()
  @Get('tailoring/terms')
  @ApiOkResponse({ schema: openApi(tailoringTermsSchema) })
  terms(): Promise<TailoringTerms> {
    return this.tailoring.terms();
  }

  @Post('tailoring/orders')
  @ApiBody({ schema: openApi(tailoringRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  @ApiConflictResponse({ description: 'Костюм із такою назвою вже є або забагато заявок' })
  create(
    @CurrentUser() user: Profile,
    @Body(new ZodPipe(tailoringRequestSchema)) request: TailoringRequest,
  ): Promise<TailoringOrder> {
    return this.tailoring.create(user, request);
  }

  @Get('tailoring/orders')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(tailoringOrderSchema) } })
  mine(@CurrentUser() user: Profile): Promise<TailoringOrder[]> {
    return this.tailoring.mine(user);
  }

  @Get('tailoring/orders/:id')
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  findOne(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<TailoringOrder> {
    return this.tailoring.findOne(user, id);
  }

  /** Клієнт погоджується з пропозицією майстра або забирає заявку. */
  @Post('tailoring/orders/:id/answer')
  @HttpCode(200)
  @ApiBody({ schema: openApi(tailoringAnswerSchema) })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  answer(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(tailoringAnswerSchema)) { answer }: { answer: 'accept' | 'cancel' },
  ): Promise<TailoringOrder> {
    return this.tailoring.answer(user, id, answer);
  }

  @RequireRole('manager')
  @Get('manager/tailoring')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(tailoringOrderSchema) } })
  all(): Promise<TailoringOrder[]> {
    return this.tailoring.all();
  }

  @RequireRole('manager')
  @Post('manager/tailoring/:id/offer')
  @HttpCode(200)
  @ApiBody({ schema: openApi(tailoringOfferSchema, 'input') })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  offer(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(tailoringOfferSchema)) offer: TailoringOffer,
  ): Promise<TailoringOrder> {
    return this.tailoring.offer(user, id, offer);
  }

  @RequireRole('manager')
  @Post('manager/tailoring/:id/decline')
  @HttpCode(200)
  @ApiBody({ schema: openApi(tailoringReasonSchema) })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  decline(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(tailoringReasonSchema)) { reason }: { reason: string },
  ): Promise<TailoringOrder> {
    return this.tailoring.decline(user, id, reason);
  }

  /** Приймає передоплату й починає пошиття. */
  @RequireRole('manager')
  @Post('manager/tailoring/:id/start')
  @HttpCode(200)
  @ApiBody({ schema: openApi(tailoringStartSchema, 'input') })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  start(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(tailoringStartSchema)) { method }: TailoringStart,
  ): Promise<TailoringOrder> {
    return this.tailoring.start(user, id, method);
  }

  @RequireRole('manager')
  @Post('manager/tailoring/:id/stage')
  @HttpCode(200)
  @ApiBody({ schema: openApi(tailoringStageSchema, 'input') })
  @ApiOkResponse({ schema: openApi(tailoringOrderSchema) })
  setStage(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(tailoringStageSchema)) stage: TailoringStage,
  ): Promise<TailoringOrder> {
    return this.tailoring.setStage(user, id, stage);
  }
}
