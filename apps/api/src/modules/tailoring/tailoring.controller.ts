import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiConsumes, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  tailoringAnswerSchema,
  tailoringLookSchema,
  tailoringOfferSchema,
  tailoringOrderSchema,
  tailoringReasonSchema,
  tailoringRequestSchema,
  tailoringStageSchema,
  tailoringStartSchema,
  tailoringTermsSchema,
  toTailoringParts,
  type Profile,
  type TailoringLook,
  type TailoringOffer,
  type TailoringOrder,
  type TailoringRequest,
  type TailoringStage,
  type TailoringStart,
  type TailoringTerms,
} from '@alterwear/shared';
import type { Request } from 'express';
import { CurrentUser, Public, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { imageTypeOf } from '../../common/image-type.js';
import { PhotoReader } from './photo-reader.js';
import { TailoringService } from './tailoring.service.js';

@ApiTags('Пошиття')
@ApiBearerAuth()
@Controller()
export class TailoringController {
  constructor(
    @Inject(TailoringService) private readonly tailoring: TailoringService,
    @Inject(PhotoReader) private readonly photos: PhotoReader,
  ) {}

  @Public()
  @Get('tailoring/terms')
  @ApiOkResponse({ schema: openApi(tailoringTermsSchema) })
  async terms(): Promise<TailoringTerms> {
    return { ...(await this.tailoring.terms()), canReadPhoto: this.photos.isEnabled };
  }

  /** Які речі з нашого набору схожі на одяг із фото. Саме фото не зберігаємо. */
  @Post('tailoring/look')
  @HttpCode(200)
  // У безкоштовного сервісу невеликий денний запас, тому одна людина не має вичерпати його для всіх.
  @Throttle({ default: { ttl: 3_600_000, limit: 10 } })
  @ApiConsumes('image/webp', 'image/jpeg', 'image/png')
  @ApiOkResponse({ schema: openApi(tailoringLookSchema) })
  async look(@Req() request: Request): Promise<TailoringLook> {
    if (!this.photos.isEnabled) throw new NotFoundException('Розпізнавання фото вимкнено');
    const photo: unknown = request.body;
    const mimeType = Buffer.isBuffer(photo) ? imageTypeOf(photo) : null;
    if (!mimeType) throw new BadRequestException('Підходять лише фото JPEG, PNG або WebP');
    const parts = toTailoringParts(await this.photos.read(photo as Buffer, mimeType));
    if (parts.length === 0)
      throw new UnprocessableEntityException('Не видно одягу. Спробуйте інше фото, де костюм видно повністю.');
    return { parts };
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
