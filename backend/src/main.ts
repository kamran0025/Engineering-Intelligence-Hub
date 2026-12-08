import { Logger, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const port = Number(config.get<string>('PORT') || 3000);
  const frontendUrl = config.get<string>('FRONTEND_URL') || 'http://localhost:5173';

  // Every route is served under /api/v1 (e.g. GET /api/v1/health).
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  // Let the frontend (another origin in dev) call the API, with cookies from Step 2.
  app.enableCors({ origin: frontendUrl, credentials: true });

  await app.listen(port);
  new Logger('Bootstrap').log(`API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
