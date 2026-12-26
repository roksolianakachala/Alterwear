import { Module } from '@nestjs/common';
import { LooksController } from './looks.controller.js';
import { LooksService } from './looks.service.js';
import { MixService } from './mix.service.js';

@Module({ controllers: [LooksController], providers: [LooksService, MixService] })
export class LooksModule {}
