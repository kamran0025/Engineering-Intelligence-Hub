import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { ACCESS_COOKIE } from './auth/auth-cookie.service.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  // Swagger is the API contract between the apps: http://localhost:3000/docs (JSON at /docs-json).
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Engineering Intelligence Hub API')
    .setVersion('1')
    .setDescription(
      'All routes live under /api/v1. Sessions are httpOnly cookies set by the GitHub login: ' +
        'log in through the browser first. State-changing requests need the X-Requested-With: XMLHttpRequest header.',
    )
    .addCookieAuth(ACCESS_COOKIE)
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, swaggerConfig));

  const port = app.get(AppConfigService).get('PORT');
  await app.listen(port);
  new Logger('Bootstrap').log(
    `API listening on http://localhost:${port}/api/v1 (docs: http://localhost:${port}/docs)`,
  );
}

void bootstrap();
