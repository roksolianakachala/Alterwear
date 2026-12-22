import { Body, Controller, Get, HttpCode, Inject, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  notificationsReadSchema,
  notificationsSchema,
  type Notifications,
  type NotificationsRead,
  type Profile,
} from '@alterwear/shared';
import { CurrentUser } from '../../auth/decorators.js';
import { openApi, ZodPipe } from '../../common/zod.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('Сповіщення')
@ApiBearerAuth()
@Controller('me/notifications')
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOkResponse({ schema: openApi(notificationsSchema) })
  list(@CurrentUser() user: Profile): Promise<Notifications> {
    return this.notifications.list(user.id);
  }

  @Put('read')
  @HttpCode(204)
  @ApiBody({ schema: openApi(notificationsReadSchema) })
  markRead(@CurrentUser() user: Profile, @Body(new ZodPipe(notificationsReadSchema)) { upTo }: NotificationsRead): Promise<void> {
    return this.notifications.markRead(user.id, upTo);
  }
}
