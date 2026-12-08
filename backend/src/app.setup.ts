import { type INestApplication, VersioningType } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { REQUEST_ID_HEADER, requestIdMiddleware } from './common/request-id.middleware.js';
import { AppConfigService } from './config/app-config.service.js';

/**
 * HTTP setup shared by main.ts and the e2e tests, so tests run against the same app.
 * Guards, the validation pipe and the exception filter are registered globally in AppModule.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(AppConfigService);

  // Every route is served under /api/v1 (e.g. GET /api/v1/health). Swagger stays at /docs.
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('FRONTEND_URL'),
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    exposedHeaders: [REQUEST_ID_HEADER],
  });
}
