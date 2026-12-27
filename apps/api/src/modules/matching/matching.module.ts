import { Module } from '@nestjs/common';
import { CustomersModule } from '../customers/customers.module.js';
import { FittingController } from './fitting.controller.js';
import { MatchingController } from './matching.controller.js';
import { MatchingService } from './matching.service.js';

@Module({ imports: [CustomersModule], controllers: [MatchingController, FittingController], providers: [MatchingService] })
export class MatchingModule {}
