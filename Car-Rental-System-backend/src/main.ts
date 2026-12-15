import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { applySecurity, setupSwagger } from './app.setup';
import { ValidationPipe } from '@nestjs/common';
import * as dotenv from 'dotenv';

dotenv.config();

const DEFAULT_JWT_SECRET = 'change-me-generate-with-openssl-rand-base64-32';

async function bootstrap() {
  // Refuse to boot in production with the placeholder secret from .env.example.
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_JWT_SECRET)
  ) {
    throw new Error(
      'JWT_SECRET is unset or still the example value. Generate one with: openssl rand -base64 32',
    );
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // CORS. A wildcard origin is not valid alongside credentials — browsers reject it —
  // so the allowed origins come from config and default to the local Next.js dev server.
  const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  // Security headers and the proxy setting the rate limiter relies on.
  applySecurity(app);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Swagger is off in production unless ENABLE_SWAGGER=true.
  setupSwagger(app, 'api');

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`Swagger documentation: http://localhost:${port}/api`);
}
void bootstrap().catch((error) => {
  console.error('Failed to start:', error);
  process.exit(1);
});
