import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';

const EVENTS_INTERVAL_MS = 5_000;
const EMAILS_INTERVAL_MS = 15_000;
const REMINDERS_INTERVAL_MS = 10 * 60_000;

/** Перетворює події на сповіщення й нагадує про видачу та повернення. */
@Injectable()
export class NotificationsJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(NotificationsJob.name);
  private readonly timers: NodeJS.Timeout[] = [];
  private readonly running = new Set<string>();

  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  onApplicationBootstrap() {
    if (process.env.JOBS === 'off') return;
    this.every(EVENTS_INTERVAL_MS, 'обробити події', () => this.notifications.processEvents());
    this.every(EMAILS_INTERVAL_MS, 'надіслати листи', () => this.notifications.sendEmails());
    this.every(REMINDERS_INTERVAL_MS, 'надіслати нагадування', () => this.notifications.remind());
  }

  onApplicationShutdown() {
    this.timers.forEach(clearInterval);
  }

  private every(interval: number, name: string, work: () => Promise<unknown>) {
    const run = async () => {
      if (this.running.has(name)) return;
      this.running.add(name);
      try {
        await work();
      } catch (error) {
        this.logger.error(`Не вдалося ${name}`, error);
      } finally {
        this.running.delete(name);
      }
    };
    void run();
    this.timers.push(setInterval(() => void run(), interval));
  }
}
