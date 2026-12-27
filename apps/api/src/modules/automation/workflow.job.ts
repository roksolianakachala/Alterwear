import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { WorkflowService } from './workflow.service.js';

const INTERVAL_MS = 60_000;

/**
 * Раз на хвилину просуває броні за правилами прокату. Від подвійного бронювання
 * захищає не ця задача, а транзакції та обмеження в базі.
 */
@Injectable()
export class WorkflowJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(WorkflowJob.name);
  private timer: NodeJS.Timeout | undefined;
  private isRunning = false;

  constructor(@Inject(WorkflowService) private readonly workflow: WorkflowService) {}

  onApplicationBootstrap() {
    if (process.env.JOBS === 'off') return;
    void this.run();
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  private async run() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.workflow.run();
    } catch (error) {
      this.logger.error('Не вдалося опрацювати броні', error);
    } finally {
      this.isRunning = false;
    }
  }
}
