import { INestApplication, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

/**
 * Swagger lists every route and its payloads, which is useful to us and to an
 * attacker. It is on outside production and must be switched on explicitly
 * (ENABLE_SWAGGER=true) in production.
 */
export function isSwaggerEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NODE_ENV !== 'production' || env.ENABLE_SWAGGER === 'true';
}

/**
 * Security headers, and the proxy setting the rate limiter depends on.
 *
 * Behind a platform proxy (Render, Vercel) every request arrives from the
 * proxy's address, so without `trust proxy` the rate limiter would count the
 * whole internet as one client. TRUST_PROXY is the number of proxy hops in
 * front of the app: it defaults to 1 in production and 0 elsewhere.
 */
export function applySecurity(
  app: NestExpressApplication,
  env: NodeJS.ProcessEnv = process.env,
): void {
  app.use(helmet());
  const hops = Number.parseInt(
    env.TRUST_PROXY ?? (env.NODE_ENV === 'production' ? '1' : '0'),
    10,
  );
  if (Number.isFinite(hops) && hops > 0) {
    app.set('trust proxy', hops);
  }
}

/** Mounts Swagger at `path` when it is enabled. Returns whether it was. */
export function setupSwagger(
  app: INestApplication,
  path: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!isSwaggerEnabled(env)) {
    return false;
  }
  const config = new DocumentBuilder()
    .setTitle('Car Rental System API')
    .setDescription('API documentation for the Car Rental System')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();
  SwaggerModule.setup(path, app, SwaggerModule.createDocument(app, config));
  new Logger('Swagger').log(`API docs mounted at /${path}`);
  return true;
}
