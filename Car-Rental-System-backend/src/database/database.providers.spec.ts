import { DataSource } from 'typeorm';
import { databaseProviders } from './database.providers';

describe('databaseProviders', () => {
  const provider = databaseProviders[0];

  it('exposes the existing DataSource instead of opening another connection', () => {
    const existing = { isInitialized: true } as unknown as DataSource;
    expect(provider.provide).toBe('DATA_SOURCE');
    expect(provider.inject).toEqual([DataSource]);
    expect(provider.useFactory(existing)).toBe(existing);
  });
});
