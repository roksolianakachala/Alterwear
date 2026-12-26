import { Module } from '@nestjs/common';
import { FamiliesService } from './families.service.js';
import { LooksController } from './looks.controller.js';
import { LooksService } from './looks.service.js';
import { MixService } from './mix.service.js';

@Module({ controllers: [LooksController], providers: [LooksService, MixService, FamiliesService] })
export class LooksModule {}
