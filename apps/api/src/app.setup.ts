import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MAX_IMAGE_BYTES, MAX_MODEL_BYTES } from '@alterwear/shared';
import helmet from 'helmet';

/** Спільне для справжнього запуску й тестів. */
export function setupApp(app: INestApplication): void {
  // У хмарі запит проходить через проксі, а обмеження частоти має бачити справжню адресу клієнта.
  if (process.env.RENDER) app.getHttpAdapter().getInstance().set('trust proxy', true);
  app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
  app.use(helmet());
  // Фото й моделі приходять як є, без форми.
  (app as NestExpressApplication).useBodyParser('raw', { type: 'image/*', limit: MAX_IMAGE_BYTES });
  (app as NestExpressApplication).useBodyParser('raw', { type: 'model/gltf-binary', limit: MAX_MODEL_BYTES });
  app.enableCors({ origin: app.get(ConfigService).getOrThrow<string>('WEB_ORIGIN') });
  app.enableShutdownHooks();

  const openApi = new DocumentBuilder().setTitle('Alterwear API').setVersion('1').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, openApi));
}
