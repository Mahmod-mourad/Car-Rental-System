import { DataSource } from 'typeorm';

/**
 * `DATA_SOURCE` is the connection TypeOrmModule.forRoot already opened from
 * config/data-source.ts. It is not a second connection.
 *
 * This provider used to build and initialise its own DataSource, with
 * `synchronize` on outside production and its own hardcoded TLS settings. That
 * second connection made the app reshape the schema on boot (dropping objects the
 * entities do not describe, such as the bookings_no_overlap exclusion constraint)
 * and bypassed the TLS configuration. Having one DataSource means the migrations
 * are the only thing that changes the schema, as the rest of the project assumes.
 */
export const databaseProviders = [
  {
    provide: 'DATA_SOURCE',
    inject: [DataSource],
    useFactory: (dataSource: DataSource) => dataSource,
  },
];
