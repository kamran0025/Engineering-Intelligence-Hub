import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter.js';
import { CsrfGuard } from './common/guards/csrf.guard.js';
import { createValidationPipe } from './common/validation.js';
import { AppConfigModule } from './config/config.module.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReposModule } from './repos/repos.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [AppConfigModule, PrismaModule, AuthModule, UsersModule, ReposModule],
  controllers: [HealthController],
  providers: [
    // Global guards run in this order: CSRF first, then authentication (routes opt out with @Public()).
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
