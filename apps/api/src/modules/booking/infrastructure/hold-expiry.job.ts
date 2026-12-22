import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { BookingService } from '../application/booking.service.js';

const INTERVAL_MS = 60_000;

/**
 * Раз на хвилину прибирає прострочені резерви. Правильність броней від цього
 * не залежить: строк резерву перевіряє кожен запит. Задача лише наводить лад.
 */
@Injectable()
export class HoldExpiryJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(HoldExpiryJob.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(@Inject(BookingService) private readonly bookings: BookingService) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  private async run() {
    if (this.running) return;
    this.running = true;
    try {
      const count = await this.bookings.expireHolds();
      if (count > 0) this.logger.log(`Знято прострочених резервів: ${count}`);
    } catch (error) {
      this.logger.error('Не вдалося зняти прострочені резерви', error);
    } finally {
      this.running = false;
    }
  }
}
