import './config/load-env';
import './instrument';
import './tracing';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import LokiTransport from 'winston-loki';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

function buildLogger() {
  const transports: winston.transport[] = [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.simple(),
      ),
    }),
  ];
  const lokiUrl = process.env.LOKI_URL;
  if (lokiUrl) {
    transports.push(
      new LokiTransport({
        host: lokiUrl,
        labels: { app: 'honks-api' },
        json: true,
        onConnectionError: (err) => console.error('Loki connection error', err),
      }),
    );
  }
  return WinstonModule.createLogger({ transports });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: buildLogger() });
  configureApp(app);

  const port = app.get(ConfigService).get<number>('PORT', 3000);
  await app.listen(port);
  new Logger('Bootstrap').log(`API listening on port ${port}`);
}
void bootstrap();
