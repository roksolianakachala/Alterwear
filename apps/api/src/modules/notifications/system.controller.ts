import { Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { systemStatusSchema, type SystemStatus } from '@alterwear/shared';
import { RequireRole } from '../../auth/decorators.js';
import { openApi } from '../../common/zod.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('Адміністратор')
@ApiBearerAuth()
@RequireRole('admin')
@Controller('admin/system')
export class SystemController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOkResponse({ schema: openApi(systemStatusSchema) })
  status(): Promise<SystemStatus> {
    return this.notifications.status();
  }

  @Post('retry')
  @HttpCode(204)
  retry(): Promise<void> {
    return this.notifications.retryFailed();
  }
}
