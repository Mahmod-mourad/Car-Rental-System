import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Makes "a vehicle cannot be booked twice for the same day" a rule of the
 * database, not only of the application.
 *
 * BookingsService.create serialises requests with a row lock and checks for
 * overlaps first. That is right for the happy path, but any other writer (an
 * update, a script, a second service, a future code path that forgets the lock)
 * could still double-book. The exclusion constraint is the backstop.
 *
 * - `daterange(start_date, end_date, '[]')` is inclusive on both ends, the same
 *   as the application check (`start <= :end AND end >= :start`): a same-day
 *   handover counts as a conflict.
 * - Cancelled bookings are excluded by the WHERE clause, so cancelling frees the
 *   dates again.
 * - btree_gist lets a GiST index handle the plain `vehicle_id =` part.
 */
export class AddBookingOverlapExclusion1765800000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Adding the constraint fails on a table that already holds an overlap.
    // Say which rows, rather than leave the operator with a bare Postgres error.
    const overlaps = (await queryRunner.query(`
        SELECT a.id AS a, b.id AS b, a.vehicle_id
        FROM bookings a
        JOIN bookings b
          ON a.vehicle_id = b.vehicle_id
         AND a.id < b.id
         AND a.status <> 'cancelled'
         AND b.status <> 'cancelled'
         AND daterange(a.start_date, a.end_date, '[]')
             && daterange(b.start_date, b.end_date, '[]')
        LIMIT 10
      `)) as Array<{ a: string; b: string; vehicle_id: string }>;
    if (overlaps.length > 0) {
      const pairs = overlaps
        .map((o) => `${o.a} / ${o.b} (vehicle ${o.vehicle_id})`)
        .join(', ');
      throw new Error(
        `Cannot add the booking overlap constraint: overlapping bookings already exist. ` +
          `Cancel or move one of each pair first: ${pairs}`,
      );
    }

    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    await queryRunner.query(`
      ALTER TABLE "bookings"
      ADD CONSTRAINT "bookings_no_overlap"
      EXCLUDE USING gist (
        "vehicle_id" WITH =,
        daterange("start_date", "end_date", '[]') WITH &&
      )
      WHERE ("status" <> 'cancelled')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_no_overlap"`,
    );
    // btree_gist is left installed: it is harmless, and dropping an extension
    // this migration may not have been the one to create could break other objects.
  }
}
