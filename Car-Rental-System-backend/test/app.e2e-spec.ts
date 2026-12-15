import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { dataSourceOptions } from './../src/config/data-source';

// Runs first on purpose: any earlier boot of the app would already have changed
// the schema this test wants to see untouched.
describe('Booting the app (e2e)', () => {
  it('does not change the migrated schema', async () => {
    // The app used to open a second connection with `synchronize` on outside
    // production. That silently dropped schema objects the entities do not know
    // about, such as the bookings_no_overlap exclusion constraint.
    const inspector = new DataSource({ ...dataSourceOptions, logging: false });
    await inspector.initialize();
    try {
      await inspector.runMigrations();
      const constraints = async () =>
        (
          await inspector.query(
            `SELECT conname FROM pg_constraint WHERE conrelid = 'bookings'::regclass ORDER BY conname`,
          )
        ).map((row) => row.conname);

      const before = await constraints();
      expect(before).toContain('bookings_no_overlap');

      const moduleFixture = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      const app = moduleFixture.createNestApplication();
      await app.init();
      await app.close();

      expect(await constraints()).toEqual(before);
    } finally {
      await inspector.destroy();
    }
  });
});

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });
});
