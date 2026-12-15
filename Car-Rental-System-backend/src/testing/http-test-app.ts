import { INestApplication, Type, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import type { App } from 'supertest/types';
import { UserRole } from '../database/entities/user.entity';

export const TEST_JWT_SECRET =
  'test-secret-that-is-long-enough-for-hs256-0123456789';

/**
 * Boots a real Nest HTTP app around one controller with the production guard
 * stack (global JwtAuthGuard + RolesGuard, real passport-jwt strategy) and only
 * the controller's collaborators replaced. Requests made against it exercise the
 * same authentication and authorisation path as the deployed API.
 */
export async function createHttpTestApp(options: {
  controller: Type<unknown>;
  providers: unknown[];
}): Promise<{
  app: INestApplication;
  tokenFor: (role: UserRole, userId?: string) => string;
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      PassportModule,
      JwtModule.register({
        secret: TEST_JWT_SECRET,
        signOptions: { expiresIn: '1h' },
      }),
    ],
    controllers: [options.controller],
    providers: [
      ...(options.providers as never[]),
      JwtStrategy,
      { provide: ConfigService, useValue: { get: () => TEST_JWT_SECRET } },
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();

  const jwt = moduleRef.get(JwtService);
  const tokenFor = (role: UserRole, userId = `user-${role}`) =>
    jwt.sign({ sub: userId, email: `${userId}@example.com`, role });

  return { app, tokenFor };
}

/** The app's HTTP server, typed the way supertest expects it. */
export function httpServer(app: INestApplication): App {
  return app.getHttpServer() as App;
}
