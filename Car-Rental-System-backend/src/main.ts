import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { applySecurity, setupSwagger } from './app.setup';
import { Logger, ValidationPipe } from '@nestjs/common';
import * as dotenv from 'dotenv';

dotenv.config();

async function bootstrap() {
  // JWT_SECRET is validated while the config loads (config/configuration.ts), so a
  // missing or weak secret stops the process before it listens, in every environment.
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
  const swaggerMounted = setupSwagger(app, 'api');

  const port = process.env.PORT || 3001;
  await app.listen(port);
  const logger = new Logger('Bootstrap');
  logger.log(`Application is running on port ${port}`);
  if (swaggerMounted) {
    logger.log('Swagger documentation: /api');
  }
}
void bootstrap().catch((error) => {
  new Logger('Bootstrap').error(
    'Failed to start',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
