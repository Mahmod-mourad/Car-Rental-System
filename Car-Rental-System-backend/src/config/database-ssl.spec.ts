import { buildDatabaseSsl } from './database-ssl';

describe('buildDatabaseSsl', () => {
  it('is off outside production', () => {
    expect(buildDatabaseSsl({ NODE_ENV: 'development' })).toBe(false);
    expect(buildDatabaseSsl({})).toBe(false);
  });

  it('is on in production and verifies the server certificate by default', () => {
    expect(buildDatabaseSsl({ NODE_ENV: 'production' })).toEqual({
      rejectUnauthorized: true,
    });
  });

  it('only skips verification when DATABASE_SSL_REJECT_UNAUTHORIZED is exactly "false"', () => {
    expect(
      buildDatabaseSsl({
        NODE_ENV: 'production',
        DATABASE_SSL_REJECT_UNAUTHORIZED: 'false',
      }),
    ).toEqual({ rejectUnauthorized: false });
    for (const value of ['0', 'no', 'FALSE', '', 'true']) {
      expect(
        buildDatabaseSsl({
          NODE_ENV: 'production',
          DATABASE_SSL_REJECT_UNAUTHORIZED: value,
        }),
      ).toEqual({ rejectUnauthorized: true });
    }
  });

  it('can trust a specific CA instead of switching verification off', () => {
    expect(
      buildDatabaseSsl({
        NODE_ENV: 'production',
        DATABASE_SSL_CA:
          '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
      }),
    ).toEqual({
      rejectUnauthorized: true,
      ca: '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
    });
  });

  it('allows TLS to be turned off in production for a database on a private network', () => {
    expect(
      buildDatabaseSsl({ NODE_ENV: 'production', DATABASE_SSL: 'false' }),
    ).toBe(false);
  });

  it('allows TLS to be turned on outside production', () => {
    expect(
      buildDatabaseSsl({ NODE_ENV: 'development', DATABASE_SSL: 'true' }),
    ).toEqual({ rejectUnauthorized: true });
  });
});
