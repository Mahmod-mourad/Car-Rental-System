/**
 * Vercel Serverless entrypoint for the Car Rental API.
 *
 * Mirrors src/main.ts (CORS, validation pipe, swagger) but skips `listen()` —
 * Vercel drives the Express instance per request instead.
 *
 * The global prefix is `api`, matching how the frontend builds its base URL
 * (NEXT_PUBLIC_API_URL = https://<host>/api).
 */
const express = require('express');
const { NestFactory } = require('@nestjs/core');
const { ExpressAdapter } = require('@nestjs/platform-express');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/app.module');
const { applySecurity, setupSwagger } = require('../dist/app.setup');

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const server = express();
      const app = await NestFactory.create(AppModule, new ExpressAdapter(server));

      const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

      app.enableCors({
        origin: corsOrigins,
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
        credentials: true,
      });

      applySecurity(app);

      app.setGlobalPrefix('api');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          transform: true,
          forbidNonWhitelisted: true,
        }),
      );

      // Mounted before init() so the docs route is registered ahead of the 404 handler.
      // Off in production unless ENABLE_SWAGGER=true.
      setupSwagger(app, 'api/docs');

      await app.init();

      return app;
    })().catch((error) => {
      appPromise = null;
      throw error;
    });
  }
  return appPromise;
}

module.exports = async (req, res) => {
  try {
    const app = await getApp();
    const instance = app.getHttpAdapter().getInstance();
    return instance(req, res);
  } catch (error) {
    console.error('Serverless handler failed:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ message: 'Internal server error' }));
  }
};
