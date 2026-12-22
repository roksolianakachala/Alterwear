import { Module } from '@nestjs/common';
import { Mailer } from './mailer.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsJob } from './notifications.job.js';
import { NotificationsService } from './notifications.service.js';
import { SystemController } from './system.controller.js';

@Module({ controllers: [NotificationsController, SystemController], providers: [NotificationsService, NotificationsJob, Mailer] })
export class NotificationsModule {}
