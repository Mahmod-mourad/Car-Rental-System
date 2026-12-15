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
const { AppModule } = require('../dist/app.module');
const { configureApp, setupSwagger } = require('../dist/app.setup');

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const server = express();
      const app = await NestFactory.create(AppModule, new ExpressAdapter(server));

      // CORS, security headers and the global validation pipe, shared with main.ts.
      configureApp(app);
      app.setGlobalPrefix('api');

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
