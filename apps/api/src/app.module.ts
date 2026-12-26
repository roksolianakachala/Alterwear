import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module.js';
import { validateEnvironment } from './config.js';
import { DatabaseModule } from './db/database.module.js';
import { HealthModule } from './health/health.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AutomationModule } from './modules/automation/automation.module.js';
import { BookingModule } from './modules/booking/booking.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { MatchingModule } from './modules/matching/matching.module.js';
import { LooksModule } from './modules/looks/looks.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { RentalModule } from './modules/rental/rental.module.js';
import { RulesModule } from './modules/rules/rules.module.js';
import { TailoringModule } from './modules/tailoring/tailoring.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';

const isProduction = process.env.NODE_ENV === 'production';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        ...(isProduction ? {} : { transport: { target: 'pino-pretty', options: { singleLine: true } } }),
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    AuthModule,
    CustomersModule,
    CatalogModule,
    InventoryModule,
    BookingModule,
    MatchingModule,
    LooksModule,
    RentalModule,
    RulesModule,
    TailoringModule,
    AutomationModule,
    ReviewsModule,
    NotificationsModule,
    AdminModule,
    HealthModule,
  ],
})
export class AppModule {}
