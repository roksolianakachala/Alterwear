import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  adminCostumeRowSchema,
  adminCostumeSchema,
  componentInputSchema,
  costumeInputSchema,
  discountsSchema,
  itemInputSchema,
  logPageSchema,
  logQuerySchema,
  newItemSchema,
  referencesSchema,
  roleChangeSchema,
  ruleInputSchema,
  themeInputSchema,
  usersPageSchema,
  usersQuerySchema,
  type AdminCostume,
  type AdminCostumeRow,
  type ComponentInput,
  type CostumeInput,
  type Discount,
  type ItemInput,
  type LogPage,
  type LogQuery,
  type NewItem,
  type Profile,
  type References,
  type Role,
  type RuleInput,
  type ThemeInput,
  type UsersPage,
  type UsersQuery,
} from '@alterwear/shared';
import { CurrentUser, RequireRole } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { AdminService } from './admin.service.js';

@ApiTags('Адміністратор')
@ApiBearerAuth()
@RequireRole('admin')
@Controller('admin')
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Get('costumes')
  @ApiOkResponse({ schema: { type: 'array', items: openApi(adminCostumeRowSchema) } })
  costumes(): Promise<AdminCostumeRow[]> {
    return this.admin.costumes();
  }

  @Get('costumes/:id')
  @ApiOkResponse({ schema: openApi(adminCostumeSchema) })
  costume(@Param('id', ParseIntPipe) id: number): Promise<AdminCostume> {
    return this.admin.costume(id);
  }

  @Post('costumes')
  @ApiBody({ schema: openApi(costumeInputSchema, 'input') })
  async createCostume(
    @CurrentUser() user: Profile,
    @Body(new ZodPipe(costumeInputSchema)) body: CostumeInput,
  ): Promise<{ id: number }> {
    return { id: await this.admin.createCostume(user, body) };
  }

  @Put('costumes/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(costumeInputSchema, 'input') })
  updateCostume(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(costumeInputSchema)) body: CostumeInput,
  ): Promise<void> {
    return this.admin.updateCostume(user, id, body);
  }

  /** Тематики, види речей, правила сумісності та знижки одним запитом. */
  @Get('references')
  @ApiOkResponse({ schema: openApi(referencesSchema) })
  references(): Promise<References> {
    return this.admin.references();
  }

  @Post('themes')
  @HttpCode(204)
  @ApiBody({ schema: openApi(themeInputSchema, 'input') })
  addTheme(@CurrentUser() user: Profile, @Body(new ZodPipe(themeInputSchema)) body: ThemeInput): Promise<void> {
    return this.admin.saveTheme(user, null, body);
  }

  @Put('themes/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(themeInputSchema, 'input') })
  updateTheme(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(themeInputSchema)) body: ThemeInput,
  ): Promise<void> {
    return this.admin.saveTheme(user, id, body);
  }

  @Delete('themes/:id')
  @HttpCode(204)
  deleteTheme(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.admin.deleteTheme(user, id);
  }

  @Post('components')
  @HttpCode(204)
  @ApiBody({ schema: openApi(componentInputSchema, 'input') })
  addComponent(@CurrentUser() user: Profile, @Body(new ZodPipe(componentInputSchema)) body: ComponentInput): Promise<void> {
    return this.admin.saveComponent(user, null, body);
  }

  @Put('components/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(componentInputSchema, 'input') })
  updateComponent(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(componentInputSchema)) body: ComponentInput,
  ): Promise<void> {
    return this.admin.saveComponent(user, id, body);
  }

  @Delete('components/:id')
  @HttpCode(204)
  deleteComponent(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.admin.deleteComponent(user, id);
  }

  @Post('rules')
  @HttpCode(204)
  @ApiBody({ schema: openApi(ruleInputSchema, 'input') })
  addRule(@CurrentUser() user: Profile, @Body(new ZodPipe(ruleInputSchema)) body: RuleInput): Promise<void> {
    return this.admin.addRule(user, body);
  }

  @Delete('rules/:id')
  @HttpCode(204)
  deleteRule(@CurrentUser() user: Profile, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.admin.deleteRule(user, id);
  }

  @Put('discounts')
  @HttpCode(204)
  @ApiBody({ schema: openApi(discountsSchema, 'input') })
  setDiscounts(@CurrentUser() user: Profile, @Body(new ZodPipe(discountsSchema)) body: Discount[]): Promise<void> {
    return this.admin.setDiscounts(user, body);
  }

  @Post('items')
  @HttpCode(204)
  @ApiBody({ schema: openApi(newItemSchema, 'input') })
  addItem(@CurrentUser() user: Profile, @Body(new ZodPipe(newItemSchema)) body: NewItem): Promise<void> {
    return this.admin.addItem(user, body);
  }

  @Put('items/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(itemInputSchema, 'input') })
  updateItem(
    @CurrentUser() user: Profile,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(itemInputSchema)) body: ItemInput,
  ): Promise<void> {
    return this.admin.updateItem(user, id, body);
  }

  @Get('users')
  @ApiOkResponse({ schema: openApi(usersPageSchema) })
  users(@Query(new ZodPipe(usersQuerySchema)) query: UsersQuery): Promise<UsersPage> {
    return this.admin.users(query);
  }

  @Patch('users/:id')
  @HttpCode(204)
  @ApiBody({ schema: openApi(roleChangeSchema) })
  setRole(
    @CurrentUser() user: Profile,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(roleChangeSchema)) { role }: { role: Role },
  ): Promise<void> {
    return this.admin.setRole(user, id, role);
  }

  @Get('log')
  @ApiOkResponse({ schema: openApi(logPageSchema) })
  log(@Query(new ZodPipe(logQuerySchema)) query: LogQuery): Promise<LogPage> {
    return this.admin.log(query);
  }
}
