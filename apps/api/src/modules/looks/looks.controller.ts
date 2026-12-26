import { Body, Controller, Delete, Get, HttpCode, Inject, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  availabilitySchema,
  familyCalendarRequestSchema,
  familyCheckRequestSchema,
  familyCheckSchema,
  familySetSchema,
  lookRequestSchema,
  lookResultSchema,
  mixCalendarRequestSchema,
  mixCheckRequestSchema,
  mixCheckSchema,
  savedLookRequestSchema,
  savedLookSchema,
  wardrobeQuerySchema,
  wardrobeSchema,
  type Audience,
  type Availability,
  type FamilyCalendarRequest,
  type FamilyCheck,
  type FamilyCheckRequest,
  type FamilySet,
  type LookRequest,
  type LookResult,
  type MixCalendarRequest,
  type MixCheck,
  type MixCheckRequest,
  type Profile,
  type SavedLook,
  type SavedLookRequest,
  type Wardrobe,
} from '@alterwear/shared';
import { CurrentUser, Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { FamiliesService } from './families.service.js';
import { LooksService } from './looks.service.js';
import { MixService } from './mix.service.js';

@ApiTags('Конструктор образів')
@ApiBearerAuth()
@Controller()
export class LooksController {
  constructor(
    @Inject(LooksService) private readonly looks: LooksService,
    @Inject(MixService) private readonly mixes: MixService,
    @Inject(FamiliesService) private readonly families: FamiliesService,
  ) {}

  /** Сімейні теми з костюмами для мами, тата й дітей. */
  @Public()
  @Get('families')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(familySetSchema) } })
  familySets(): Promise<FamilySet[]> {
    return this.families.list();
  }

  /** Дні, коли вільні костюми для всієї родини разом. */
  @Public()
  @Post('families/availability')
  @HttpCode(200)
  @ApiBody({ schema: openApi(familyCalendarRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(availabilitySchema) })
  familyCalendar(@Body(new ZodPipe(familyCalendarRequestSchema)) request: FamilyCalendarRequest): Promise<Availability> {
    return this.families.calendar(request);
  }

  /** Комплект і ціна для кожного в родині. Нічого не резервує. */
  @Public()
  @Post('families/check')
  @HttpCode(200)
  @ApiBody({ schema: openApi(familyCheckRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(familyCheckSchema) })
  familyCheck(@Body(new ZodPipe(familyCheckRequestSchema)) request: FamilyCheckRequest): Promise<FamilyCheck> {
    return this.families.check(request);
  }

  /** Усі речі, з яких можна скласти власний образ. */
  @Public()
  @Get('wardrobe')
  @ApiQuery({ name: 'filters', style: 'form', explode: true, schema: openApi(wardrobeQuerySchema, 'input') })
  @ApiOkResponse({ schema: openApi(wardrobeSchema) })
  wardrobe(@Query(new ZodPipe(wardrobeQuerySchema)) { audience }: { audience: Audience }): Promise<Wardrobe> {
    return this.mixes.wardrobe(audience);
  }

  /** Дні, коли вільні всі вибрані речі разом. */
  @Public()
  @Post('mixes/availability')
  @HttpCode(200)
  @ApiBody({ schema: openApi(mixCalendarRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(availabilitySchema) })
  mixCalendar(@Body(new ZodPipe(mixCalendarRequestSchema)) request: MixCalendarRequest): Promise<Availability> {
    return this.mixes.calendar(request);
  }

  /** Ціна й стан кожної речі власного образу. Нічого не резервує. */
  @Public()
  @Post('mixes/check')
  @HttpCode(200)
  @ApiBody({ schema: openApi(mixCheckRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(mixCheckSchema) })
  mixCheck(@Body(new ZodPipe(mixCheckRequestSchema)) request: MixCheckRequest): Promise<MixCheck> {
    return this.mixes.check(request);
  }

  /** Сумісність, доступність і ціна вибраного образу. Нічого не резервує. */
  @Public()
  @Post('looks/compose')
  @HttpCode(200)
  @ApiBody({ schema: openApi(lookRequestSchema, 'input') })
  @ApiOkResponse({ schema: openApi(lookResultSchema) })
  compose(@Body(new ZodPipe(lookRequestSchema)) request: LookRequest): Promise<LookResult> {
    return this.looks.compose(request);
  }

  @Get('me/looks')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(savedLookSchema) } })
  list(@CurrentUser() user: Profile): Promise<SavedLook[]> {
    return this.looks.list(user.id);
  }

  @Post('me/looks')
  @HttpCode(204)
  @ApiBody({ schema: openApi(savedLookRequestSchema) })
  save(@CurrentUser() user: Profile, @Body(new ZodPipe(savedLookRequestSchema)) look: SavedLookRequest): Promise<void> {
    return this.looks.save(user.id, look);
  }

  @Delete('me/looks/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.looks.remove(user.id, id);
  }
}
