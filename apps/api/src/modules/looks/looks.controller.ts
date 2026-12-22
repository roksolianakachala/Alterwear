import { Body, Controller, Delete, Get, HttpCode, Inject, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  lookRequestSchema,
  lookResultSchema,
  savedLookRequestSchema,
  savedLookSchema,
  type LookRequest,
  type LookResult,
  type Profile,
  type SavedLook,
  type SavedLookRequest,
} from '@alterwear/shared';
import { CurrentUser, Public } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { LooksService } from './looks.service.js';

@ApiTags('Конструктор образів')
@ApiBearerAuth()
@Controller()
export class LooksController {
  constructor(@Inject(LooksService) private readonly looks: LooksService) {}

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
