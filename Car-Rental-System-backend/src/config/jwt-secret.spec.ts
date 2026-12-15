import { requireJwtSecret } from './jwt-secret';
import configuration from './configuration';

const STRONG = 'k3Jx9vQ2mZpL7wRt5YbN8cHdF1gAeUo4SiXz6TqW0Vy=';

describe('requireJwtSecret', () => {
  it('returns a strong secret unchanged', () => {
    expect(requireJwtSecret(STRONG)).toBe(STRONG);
  });

  it.each([undefined, ''])('refuses a missing secret (%p)', (value) => {
    expect(() => requireJwtSecret(value)).toThrow('JWT_SECRET is not set');
  });

  it.each([
    'default-secret-key',
    'change-me-generate-with-openssl-rand-base64-32',
    'ci-only-secret',
    'SECRET',
  ])('refuses the placeholder %p', (value) => {
    expect(() => requireJwtSecret(value)).toThrow('known placeholder');
  });

  it('refuses a secret shorter than 32 characters', () => {
    expect(() => requireJwtSecret('a1b2c3d4e5f6g7h8')).toThrow('too short');
  });

  it('refuses a long but repetitive secret', () => {
    expect(() =>
      requireJwtSecret('abababababababababababababababababab'),
    ).toThrow('too little variety');
  });
});

describe('configuration()', () => {
  const original = process.env.JWT_SECRET;
  afterEach(() => {
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
  });

  it('fails fast when JWT_SECRET is missing instead of falling back to a default', () => {
    delete process.env.JWT_SECRET;
    expect(() => configuration()).toThrow('JWT_SECRET is not set');
  });

  it('fails fast when JWT_SECRET is weak, in any NODE_ENV', () => {
    process.env.JWT_SECRET = 'short';
    expect(() => configuration()).toThrow('too short');
  });

  it('uses the secret when it is strong', () => {
    process.env.JWT_SECRET = STRONG;
    expect(configuration().jwt.secret).toBe(STRONG);
  });
});
