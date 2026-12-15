import { ThrottlerStorage } from '@nestjs/throttler';
import { FailOpenThrottlerStorage } from './throttle-storage';
import { throttlerOptions } from './throttle';

describe('FailOpenThrottlerStorage', () => {
  const record = {
    totalHits: 3,
    timeToExpire: 10,
    isBlocked: false,
    timeToBlockExpire: 0,
  };

  it('passes the inner store result through when it works', async () => {
    const inner: ThrottlerStorage = {
      increment: jest.fn().mockResolvedValue(record),
    };
    const storage = new FailOpenThrottlerStorage(inner);
    await expect(storage.increment('k', 1000, 5, 0, 'default')).resolves.toBe(
      record,
    );
    expect(inner.increment).toHaveBeenCalledWith('k', 1000, 5, 0, 'default');
  });

  it('lets the request through, and does not throw, when the store is down', async () => {
    const inner: ThrottlerStorage = {
      increment: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    };
    const storage = new FailOpenThrottlerStorage(inner);
    const result = await storage.increment('k', 1000, 5, 0, 'default');
    expect(result.isBlocked).toBe(false);
    expect(result.totalHits).toBeLessThanOrEqual(5);
  });
});

describe('throttlerOptions storage selection', () => {
  it('uses the default in-memory store when REDIS_URL is unset', () => {
    expect(throttlerOptions({}).storage).toBeUndefined();
  });

  it('keeps the limits when REDIS_URL is unset', () => {
    expect(
      throttlerOptions({ THROTTLE_LIMIT: '7', THROTTLE_TTL_MS: '1000' })
        .throttlers,
    ).toEqual([{ limit: 7, ttl: 1000 }]);
  });

  it('uses a Redis-backed store when REDIS_URL is set', () => {
    const options = throttlerOptions({ REDIS_URL: 'redis://127.0.0.1:1' });
    expect(options.storage).toBeInstanceOf(FailOpenThrottlerStorage);
  });
});
