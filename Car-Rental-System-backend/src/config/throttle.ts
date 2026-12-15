import { ThrottlerModuleOptions } from '@nestjs/throttler';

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
 */
export function throttlerOptions(
  env: NodeJS.ProcessEnv = process.env,
): ThrottlerModuleOptions {
  return [
    {
      limit: positiveInt(env.THROTTLE_LIMIT, 100),
      ttl: positiveInt(env.THROTTLE_TTL_MS, 60_000),
    },
  ];
}
