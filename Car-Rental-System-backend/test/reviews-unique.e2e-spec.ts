import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, QueryFailedError } from 'typeorm';

import { dataSourceOptions } from '../src/config/data-source';
import { ReviewsService } from '../src/reviews/reviews.service';
import { Review } from '../src/database/entities/review.entity';
import { Booking } from '../src/database/entities/booking.entity';
import { User } from '../src/database/entities/user.entity';
import { Vehicle } from '../src/database/entities/vehicle.entity';

/**
 * Real PostgreSQL: one review per booking is enforced by the UNIQUE constraint on
 * reviews.booking_id, not only by the lookup in ReviewsService.create. Every row
 * created here is removed afterwards.
 */
describe('Reviews: one per booking (real database)', () => {
  let ds: DataSource;
  let service: ReviewsService;
  const ids = {
    users: [] as string[],
    vehicles: [] as string[],
    bookings: [] as string[],
  };

  async function fixture() {
    const userId = randomUUID();
    const vehicleId = randomUUID();
    const bookingId = randomUUID();
    await ds.query(
      `INSERT INTO users (id, email, password_hash, role) VALUES ($1, $2, 'x', 'customer')`,
      [userId, `review-${userId}@example.com`],
    );
    await ds
      .query(
        `INSERT INTO profiles (user_id, first_name, last_name) VALUES ($1, 'Nour', 'Hassan')`,
        [userId],
      )
      .catch(() => undefined);
    await ds.query(
      `INSERT INTO vehicles (id, make, model, year, type, transmission, fuel_type, seats, price_per_day, owner_id, created_at, updated_at)
       VALUES ($1, 'Test', 'Review', 2024, 'sedan', 'automatic', 'gasoline', 5, 100, $2, now(), now())`,
      [vehicleId, userId],
    );
    await ds.query(
      `INSERT INTO bookings (id, start_date, end_date, total_price, status, created_at, updated_at, user_id, vehicle_id)
       VALUES ($1, '2040-01-01', '2040-01-03', 200, 'completed', now(), now(), $2, $3)`,
      [bookingId, userId, vehicleId],
    );
    ids.users.push(userId);
    ids.vehicles.push(vehicleId);
    ids.bookings.push(bookingId);
    return { userId, vehicleId, bookingId };
  }

  beforeAll(async () => {
    ds = new DataSource({ ...dataSourceOptions, logging: false });
    await ds.initialize();
    await ds.runMigrations();
    service = new ReviewsService(
      ds.getRepository(Review),
      ds.getRepository(Booking),
      ds.getRepository(User),
      ds.getRepository(Vehicle),
    );
  });

  afterAll(async () => {
    await ds.query(`DELETE FROM reviews WHERE booking_id = ANY($1)`, [
      ids.bookings,
    ]);
    await ds.query(`DELETE FROM bookings WHERE id = ANY($1)`, [ids.bookings]);
    await ds.query(`DELETE FROM vehicles WHERE id = ANY($1)`, [ids.vehicles]);
    await ds.query(`DELETE FROM profiles WHERE user_id = ANY($1)`, [ids.users]);
    await ds.query(`DELETE FROM users WHERE id = ANY($1)`, [ids.users]);
    await ds.destroy();
  });

  it('rejects a second review row for the same booking at the database', async () => {
    const { userId, vehicleId, bookingId } = await fixture();
    const insert = () =>
      ds.query(
        `INSERT INTO reviews (rating, created_at, user_id, vehicle_id, booking_id) VALUES (5, now(), $1, $2, $3)`,
        [userId, vehicleId, bookingId],
      );
    await insert();
    const second = insert();
    await expect(second).rejects.toBeInstanceOf(QueryFailedError);
    await expect(second).rejects.toMatchObject({ code: '23505' });
  });

  it('lets exactly one of several simultaneous create() calls through', async () => {
    const { userId, bookingId } = await fixture();
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        service.create(
          { booking_id: bookingId, rating: 5, comment: 'Great' },
          userId,
        ),
      ),
    );
    const ok = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(ok).toHaveLength(1);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(BadRequestException);
      expect((r.reason as BadRequestException).message).toBe(
        'You have already reviewed this booking',
      );
    }
    const rows = (await ds.query<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM reviews WHERE booking_id = $1`,
      [bookingId],
    )) as Array<{ n: number }>;
    expect(rows[0].n).toBe(1);
  });

  it('returns the reviewer as first name and initial, with no email', async () => {
    const { userId, bookingId } = await fixture();
    const review = await service.create(
      { booking_id: bookingId, rating: 4 },
      userId,
    );
    expect(review.user_name).toBe('Nour H.');
    expect(JSON.stringify(review)).not.toContain('@');
    const list = await service.findAll();
    expect(JSON.stringify(list)).not.toContain('@example.com');
  });
});
