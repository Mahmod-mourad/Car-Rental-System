export const MIN_JWT_SECRET_LENGTH = 32;

/** Values that have appeared in this repo, its docs or its history. */
const KNOWN_PLACEHOLDERS = new Set([
  'change-me-generate-with-openssl-rand-base64-32',
  'default-secret-key',
  'ci-only-secret',
  'secret',
  'jwt_secret',
  'changeme',
]);

/**
 * Returns the secret if it is safe to sign tokens with, otherwise throws.
 *
 * There is deliberately no development exception: a fallback secret that works
 * on a laptop is the same fallback that ends up in a deployment, and anyone who
 * knows it can mint an admin token.
 */
export function requireJwtSecret(secret: string | undefined): string {
  const hint = 'Generate one with: openssl rand -base64 32';

  if (!secret) {
    throw new Error(`JWT_SECRET is not set. ${hint}`);
  }
  if (KNOWN_PLACEHOLDERS.has(secret.toLowerCase())) {
    throw new Error(`JWT_SECRET is a known placeholder value. ${hint}`);
  }
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET is too short (${secret.length} characters, minimum ${MIN_JWT_SECRET_LENGTH}). ${hint}`,
    );
  }
  if (new Set(secret).size < 8) {
    throw new Error(`JWT_SECRET has too little variety to be random. ${hint}`);
  }
  return secret;
}
