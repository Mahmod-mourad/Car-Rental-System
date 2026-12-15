import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp, setupSwagger } from './app.setup';
import * as dotenv from 'dotenv';

dotenv.config();

async function bootstrap() {
  // JWT_SECRET is validated while the config loads (config/configuration.ts), so a
  // missing or weak secret stops the process before it listens, in every environment.
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // CORS, security headers and the global validation pipe; shared with the
  // serverless entrypoint.
  configureApp(app);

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
