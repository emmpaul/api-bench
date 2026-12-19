import { maxHeaderSize } from 'node:http';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';
import type { Environment } from './config/environment.js';
import { treatUnreadableBodyAsMissing } from './http/unreadable-body.middleware.js';

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter({ maxParamLength: maxHeaderSize }),
    { bodyParser: false, logger: ['fatal', 'error', 'warn'] },
  );
  app.useBodyParser('json');
  app.use(treatUnreadableBodyAsMissing);
  app.enableShutdownHooks();
  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
