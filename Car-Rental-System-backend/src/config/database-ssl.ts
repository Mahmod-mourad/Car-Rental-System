export interface DatabaseSslOptions {
  rejectUnauthorized: boolean;
  ca?: string;
}

/**
 * TLS settings for the database connection.
 *
 * Production connects over TLS and verifies the server certificate. The previous
 * hardcoded `rejectUnauthorized: false` encrypted the connection but accepted
 * any certificate, so anyone able to intercept it could impersonate the database.
 *
 * - DATABASE_SSL=true|false          override whether TLS is used at all
 * - DATABASE_SSL_CA                  PEM of the CA to trust (managed databases
 *                                    with a private CA); keeps verification on
 * - DATABASE_SSL_REJECT_UNAUTHORIZED=false
 *                                    last resort: encrypt without verifying.
 *                                    Only the exact string "false" disables it.
 */
export function buildDatabaseSsl(
  env: NodeJS.ProcessEnv = process.env,
): false | DatabaseSslOptions {
  const enabled =
    env.DATABASE_SSL !== undefined
      ? env.DATABASE_SSL === 'true'
      : env.NODE_ENV === 'production';

  if (!enabled) {
    return false;
  }

  const options: DatabaseSslOptions = {
    rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false',
  };
  if (env.DATABASE_SSL_CA) {
    options.ca = env.DATABASE_SSL_CA;
  }
  return options;
}
