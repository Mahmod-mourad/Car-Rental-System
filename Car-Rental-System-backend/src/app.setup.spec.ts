import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsString } from 'class-validator';
import { APP_GUARD } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  applySecurity,
  configureApp,
  isSwaggerEnabled,
  parseCorsOrigins,
  setupSwagger,
} from './app.setup';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { HealthController } from './health/health.controller';
import { AUTH_THROTTLE, throttlerOptions } from './config/throttle';

describe('isSwaggerEnabled', () => {
  it('is on outside production', () => {
    expect(isSwaggerEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(isSwaggerEnabled({})).toBe(true);
  });
  it('is off in production by default', () => {
    expect(isSwaggerEnabled({ NODE_ENV: 'production' })).toBe(false);
  });
  it('is only on in production when ENABLE_SWAGGER is exactly "true"', () => {
    expect(
      isSwaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: 'true' }),
    ).toBe(true);
    expect(
      isSwaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: '1' }),
    ).toBe(false);
  });
});

describe('throttlerOptions', () => {
  it('defaults to 100 requests a minute', () => {
    expect(throttlerOptions({})).toEqual([{ limit: 100, ttl: 60_000 }]);
  });
  it('reads overrides and ignores junk', () => {
    expect(
      throttlerOptions({ THROTTLE_LIMIT: '7', THROTTLE_TTL_MS: '1000' }),
    ).toEqual([{ limit: 7, ttl: 1000 }]);
    expect(
      throttlerOptions({ THROTTLE_LIMIT: 'abc', THROTTLE_TTL_MS: '-4' }),
    ).toEqual([{ limit: 100, ttl: 60_000 }]);
  });
});

class EchoDto {
  @IsString()
  name: string;
}

@Controller('echo')
class PostController {
  @Get()
  get() {
    return { ok: true };
  }

  @Post()
  post(@Body() dto: EchoDto) {
    return dto;
  }
}

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return { ok: true };
  }
}

describe('security wiring over HTTP', () => {
  const login = jest.fn().mockResolvedValue({ access_token: 'x' });
  const register = jest.fn().mockResolvedValue({ access_token: 'x' });
  let app: NestExpressApplication;
  let server: App;
  let swaggerMounted: boolean | undefined;

  async function boot(env: NodeJS.ProcessEnv, swaggerEnv?: NodeJS.ProcessEnv) {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(throttlerOptions(env))],
      controllers: [AuthController, PingController, HealthController],
      providers: [
        { provide: AuthService, useValue: { login, register } },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    applySecurity(app, env);
    swaggerMounted = swaggerEnv
      ? setupSwagger(app, 'api', swaggerEnv)
      : undefined;
    await app.init();
    server = app.getHttpServer() as App;
  }

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('sets security headers', async () => {
    await boot({});
    const res = await request(server).get('/ping').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it(`blocks the ${AUTH_THROTTLE.default.limit + 1}th login in a window with 429`, async () => {
    await boot({});
    const body = { email: 'a@example.com', password: 'whatever123' };
    for (let i = 0; i < AUTH_THROTTLE.default.limit; i++) {
      await request(server).post('/auth/login').send(body).expect(200);
    }
    const res = await request(server)
      .post('/auth/login')
      .send(body)
      .expect(429);
    expect(res.body).toMatchObject({
      message: 'ThrottlerException: Too Many Requests',
    });
    expect(login).toHaveBeenCalledTimes(AUTH_THROTTLE.default.limit);
  });

  it('limits register on its own counter, not shared with login', async () => {
    await boot({});
    const body = { email: 'a@example.com', password: 'whatever123' };
    for (let i = 0; i < AUTH_THROTTLE.default.limit; i++) {
      await request(server).post('/auth/login').send(body).expect(200);
    }
    await request(server).post('/auth/login').send(body).expect(429);
    // login is exhausted but register still has its own budget
    await request(server).post('/auth/register').send(body).expect(201);
    for (let i = 1; i < AUTH_THROTTLE.default.limit; i++) {
      await request(server).post('/auth/register').send(body).expect(201);
    }
    await request(server).post('/auth/register').send(body).expect(429);
  });

  it('applies the global limit to ordinary routes and leaves /health alone', async () => {
    await boot({ THROTTLE_LIMIT: '3', THROTTLE_TTL_MS: '60000' });
    for (let i = 0; i < 3; i++) {
      await request(server).get('/ping').expect(200);
    }
    await request(server).get('/ping').expect(429);
    for (let i = 0; i < 10; i++) {
      await request(server).get('/health').expect(200);
    }
  });

  it('does not mount swagger in production unless enabled', async () => {
    await boot({}, { NODE_ENV: 'production' });
    expect(swaggerMounted).toBe(false);
    await request(server).get('/api').expect(404);
  });

  it('mounts swagger when enabled', async () => {
    await boot({}, { NODE_ENV: 'production', ENABLE_SWAGGER: 'true' });
    expect(swaggerMounted).toBe(true);
    await request(server).get('/api').expect(200);
  });
});

describe('configureApp (shared by main.ts and the serverless entrypoint)', () => {
  let app: NestExpressApplication;

  async function boot(env: NodeJS.ProcessEnv) {
    const moduleRef = await Test.createTestingModule({
      controllers: [PostController],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
    return app.getHttpServer() as App;
  }

  afterEach(() => app.close());

  it('rejects unknown properties, with the reason', async () => {
    const server = await boot({});
    const res = await request(server)
      .post('/echo')
      .send({ name: 'a', extra: 1 })
      .expect(400);
    expect(JSON.stringify(res.body)).toContain(
      'property extra should not exist',
    );
  });

  it('answers CORS only for the configured origins, with credentials', async () => {
    const server = await boot({
      CORS_ORIGINS: 'https://a.example, https://b.example',
    });
    const allowed = await request(server)
      .get('/echo')
      .set('Origin', 'https://b.example');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://b.example',
    );
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    const denied = await request(server)
      .get('/echo')
      .set('Origin', 'https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('defaults to the local web app origin', async () => {
    const server = await boot({});
    const res = await request(server)
      .get('/echo')
      .set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
  });

  it('applies the security headers', async () => {
    const server = await boot({});
    const res = await request(server).get('/echo');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('parseCorsOrigins', () => {
  it('splits, trims and drops empties', () => {
    expect(
      parseCorsOrigins({
        CORS_ORIGINS: ' https://a.example ,, https://b.example ',
      }),
    ).toEqual(['https://a.example', 'https://b.example']);
  });
  it('defaults to the local dev server', () => {
    expect(parseCorsOrigins({})).toEqual(['http://localhost:3000']);
  });
});
