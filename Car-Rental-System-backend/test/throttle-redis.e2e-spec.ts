import { Controller, INestApplication, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';

import { throttlerOptions } from '../src/config/throttle';

const REDIS_URL = process.env.REDIS_URL;

@Controller('login')
class LoginController {
  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login() {
    return { ok: true };
  }
}

async function bootInstance(env: NodeJS.ProcessEnv): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(throttlerOptions(env))],
    controllers: [LoginController],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

const post = (app: INestApplication) =>
  request(app.getHttpServer() as App).post('/login');

/**
 * Two app instances are what a deployment with more than one container looks like.
 * With the in-memory store each instance counts separately, so an attacker gets
 * limit x instances attempts; with Redis they share one counter.
 */
(REDIS_URL ? describe : describe.skip)(
  'Rate limit across instances (real Redis)',
  () => {
    const apps: INestApplication[] = [];

    beforeEach(async () => {
      // Fresh counters for every test.
      const redis = new Redis(REDIS_URL as string);
      await redis.flushdb();
      await redis.quit();
    });

    afterEach(async () => {
      await Promise.all(apps.splice(0).map((app) => app.close()));
    });

    it('shares one limit between two instances when REDIS_URL is set', async () => {
      const a = await bootInstance({ REDIS_URL });
      const b = await bootInstance({ REDIS_URL });
      apps.push(a, b);

      for (let i = 0; i < 3; i++) await post(a).expect(201);
      for (let i = 0; i < 2; i++) await post(b).expect(201);

      // Five attempts have been used across both instances; the sixth is refused
      // on either one.
      const viaB = await post(b).expect(429);
      expect(viaB.body).toMatchObject({
        message: 'ThrottlerException: Too Many Requests',
      });
      await post(a).expect(429);
    });

    it('control: without REDIS_URL each instance has its own counter', async () => {
      const a = await bootInstance({});
      const b = await bootInstance({});
      apps.push(a, b);

      for (let i = 0; i < 5; i++) await post(a).expect(201);
      await post(a).expect(429);
      // b has not seen any of those attempts.
      await post(b).expect(201);
    });
  },
);

describe('Rate limit when Redis is unreachable', () => {
  it('keeps serving requests instead of failing them', async () => {
    const app = await bootInstance({ REDIS_URL: 'redis://127.0.0.1:1' });
    try {
      for (let i = 0; i < 8; i++) {
        await post(app).expect(201);
      }
    } finally {
      await app.close();
    }
  }, 30_000);
});
