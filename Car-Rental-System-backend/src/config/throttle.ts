import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { ThrottlerModuleOptions } from '@nestjs/throttler';
import Redis from 'ioredis';
import { FailOpenThrottlerStorage } from './throttle-storage';

/** Credential endpoints: the brute-force and account-spam targets. */
export const AUTH_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Global rate limit, per client IP. Defaults to 100 requests a minute, which
 * leaves normal browsing alone but stops scripted scraping and flooding.
 * Override with THROTTLE_LIMIT and THROTTLE_TTL_MS.
 *
 * Counters live in memory unless REDIS_URL is set, in which case they live in
 * Redis and every instance of the API shares them. The in-memory store is fine
 * for development and tests but gives an attacker limit x instances attempts
 * once the API runs as more than one process.
 */
export function throttlerOptions(
  env: NodeJS.ProcessEnv = process.env,
): Extract<ThrottlerModuleOptions, { throttlers: unknown }> {
  const throttlers = [
    {
      limit: positiveInt(env.THROTTLE_LIMIT, 100),
      ttl: positiveInt(env.THROTTLE_TTL_MS, 60_000),
    },
  ];

  if (!env.REDIS_URL) {
    return { throttlers };
  }

  const redis = new Redis(env.REDIS_URL, {
    // A command that cannot reach Redis fails after one retry instead of waiting
    // forever, so FailOpenThrottlerStorage can let the request through. The
    // offline queue stays on: the first requests after boot are held for the
    // connection rather than being dropped.
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
  });
  redis.on('error', () => undefined); // reported per request by FailOpenThrottlerStorage
  return {
    throttlers,
    storage: new FailOpenThrottlerStorage(
      new ThrottlerStorageRedisService(redis),
    ),
  };
}
