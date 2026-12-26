import { Module } from '@nestjs/common';
import { BookingModule } from '../booking/booking.module.js';
import { TailoringModule } from '../tailoring/tailoring.module.js';
import { AutomationController } from './automation.controller.js';
import { AutomationService } from './automation.service.js';
import { WorkflowJob } from './workflow.job.js';
import { WorkflowService } from './workflow.service.js';

@Module({
  imports: [BookingModule, TailoringModule],
  controllers: [AutomationController],
  providers: [AutomationService, WorkflowService, WorkflowJob],
})
export class AutomationModule {}
