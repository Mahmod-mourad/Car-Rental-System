import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, QueryFailedError } from 'typeorm';

import { dataSourceOptions } from '../src/config/data-source';
import { BookingsService } from '../src/bookings/bookings.service';
import { NotificationsService } from '../src/notifications/notifications.service';
import {
  Booking,
  BookingStatus,
} from '../src/database/entities/booking.entity';
import { Notification } from '../src/database/entities/notification.entity';
import { User, UserRole } from '../src/database/entities/user.entity';
import {
  FuelType,
  TransmissionType,
  Vehicle,
  VehicleType,
} from '../src/database/entities/vehicle.entity';

/**
 * Runs against a real PostgreSQL/PostGIS database (the DATABASE_* variables), after
 * applying every migration. It proves the two layers that stop a double booking:
 * the row lock in BookingsService and the bookings_no_overlap exclusion constraint.
 *
 * Every row it creates is removed again, so it is safe to run against a dev database.
 */
describe('Booking overlap (real database)', () => {
  let dataSource: DataSource;
  let service: BookingsService;
  const created = { users: [] as string[], vehicles: [] as string[] };

  async function newUser(): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO users (id, email, password_hash, role) VALUES ($1, $2, 'x', $3)`,
      [id, `overlap-${id}@example.com`, UserRole.CUSTOMER],
    );
    created.users.push(id);
    return id;
  }

  async function newVehicle(ownerId: string): Promise<string> {
    const vehicle = await dataSource.getRepository(Vehicle).save(
      dataSource.getRepository(Vehicle).create({
        make: 'Test',
        model: 'Overlap',
        year: 2024,
        type: VehicleType.SEDAN,
        transmission: TransmissionType.AUTOMATIC,
        fuel_type: FuelType.GASOLINE,
        seats: 5,
        price_per_day: 100,
        owner_id: ownerId,
        // The initial migration gives these columns no default.
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    created.vehicles.push(vehicle.id);
    return vehicle.id;
  }

  /** Inserts a booking directly, bypassing the service (and so its lock and check). */
  function rawBooking(
    vehicleId: string,
    userId: string,
    start: string,
    end: string,
    status: BookingStatus = BookingStatus.CONFIRMED,
  ) {
    return dataSource.query(
      `INSERT INTO bookings (start_date, end_date, total_price, status, created_at, updated_at, user_id, vehicle_id)
       VALUES ($1, $2, 100, $3, now(), now(), $4, $5)`,
      [start, end, status, userId, vehicleId],
    );
  }

  beforeAll(async () => {
    dataSource = new DataSource({ ...dataSourceOptions, logging: false });
    await dataSource.initialize();
    await dataSource.runMigrations();

    service = new BookingsService(
      dataSource.getRepository(Booking),
      dataSource.getRepository(Vehicle),
      dataSource.getRepository(User),
      dataSource,
      new NotificationsService(dataSource.getRepository(Notification)),
    );
  });

  afterAll(async () => {
    if (created.vehicles.length) {
      await dataSource.query(
        `DELETE FROM notifications WHERE user_id = ANY($1)`,
        [created.users],
      );
      await dataSource.query(
        `DELETE FROM bookings WHERE vehicle_id = ANY($1)`,
        [created.vehicles],
      );
      await dataSource.query(`DELETE FROM vehicles WHERE id = ANY($1)`, [
        created.vehicles,
      ]);
    }
    if (created.users.length) {
      await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
        created.users,
      ]);
    }
    await dataSource.destroy();
  });

  describe('concurrent BookingsService.create', () => {
    it('lets exactly one of many simultaneous requests for the same dates succeed', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      const users = await Promise.all(Array.from({ length: 8 }, newUser));

      const results = await Promise.allSettled(
        users.map((userId) =>
          service.create(
            {
              vehicle_id: vehicleId,
              start_date: '2040-03-10',
              end_date: '2040-03-14',
            },
            userId,
          ),
        ),
      );

      const ok = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(ok).toHaveLength(1);
      expect(rejected).toHaveLength(7);
      for (const r of rejected) {
        expect(r.reason).toBeInstanceOf(ConflictException);
        expect((r.reason as ConflictException).message).toBe(
          'The vehicle is already booked for the selected dates',
        );
      }
      const rows = await dataSource.query(
        `SELECT count(*)::int AS n FROM bookings WHERE vehicle_id = $1`,
        [vehicleId],
      );
      expect((rows as Array<{ n: number }>)[0].n).toBe(1);
    });

    it('lets exactly one of several partly-overlapping ranges succeed', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      const users = await Promise.all(Array.from({ length: 4 }, newUser));
      const ranges = [
        ['2040-05-01', '2040-05-05'],
        ['2040-05-04', '2040-05-08'],
        ['2040-05-05', '2040-05-09'],
        ['2040-05-03', '2040-05-06'],
      ];

      const results = await Promise.allSettled(
        ranges.map(([start_date, end_date], i) =>
          service.create(
            { vehicle_id: vehicleId, start_date, end_date },
            users[i],
          ),
        ),
      );

      // Every range contains 05-05, so they all conflict and only one can win.
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    });

    it('lets different vehicles be booked for the same dates at the same time', async () => {
      const owner = await newUser();
      const vehicles = await Promise.all([
        newVehicle(owner),
        newVehicle(owner),
        newVehicle(owner),
      ]);
      const users = await Promise.all(vehicles.map(newUser));

      const results = await Promise.allSettled(
        vehicles.map((vehicle_id, i) =>
          service.create(
            { vehicle_id, start_date: '2040-06-01', end_date: '2040-06-03' },
            users[i],
          ),
        ),
      );

      expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    });
  });

  describe('bookings_no_overlap constraint (writers that skip the service)', () => {
    it('rejects an overlapping insert with an exclusion violation', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      await rawBooking(vehicleId, owner, '2040-07-10', '2040-07-15');

      const attempt = rawBooking(vehicleId, owner, '2040-07-12', '2040-07-20');

      await expect(attempt).rejects.toBeInstanceOf(QueryFailedError);
      await expect(attempt).rejects.toMatchObject({
        code: '23P01',
        constraint: 'bookings_no_overlap',
      });
    });

    it('treats a same-day handover as a conflict (ranges are inclusive)', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      await rawBooking(vehicleId, owner, '2040-08-01', '2040-08-05');

      await expect(
        rawBooking(vehicleId, owner, '2040-08-05', '2040-08-08'),
      ).rejects.toMatchObject({
        code: '23P01',
      });
      // The next day is free.
      await rawBooking(vehicleId, owner, '2040-08-06', '2040-08-08');
    });

    it('ignores cancelled bookings, so cancelling frees the dates', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      await rawBooking(
        vehicleId,
        owner,
        '2040-09-01',
        '2040-09-05',
        BookingStatus.CANCELLED,
      );

      await rawBooking(vehicleId, owner, '2040-09-02', '2040-09-04');
      // A second cancelled booking over the same dates is also fine.
      await rawBooking(
        vehicleId,
        owner,
        '2040-09-02',
        '2040-09-04',
        BookingStatus.CANCELLED,
      );
    });

    it('rejects un-cancelling into a conflict', async () => {
      const owner = await newUser();
      const vehicleId = await newVehicle(owner);
      await rawBooking(
        vehicleId,
        owner,
        '2040-10-01',
        '2040-10-05',
        BookingStatus.CANCELLED,
      );
      await rawBooking(vehicleId, owner, '2040-10-02', '2040-10-04');

      await expect(
        dataSource.query(
          `UPDATE bookings SET status = 'confirmed' WHERE vehicle_id = $1 AND start_date = '2040-10-01'`,
          [vehicleId],
        ),
      ).rejects.toMatchObject({ code: '23P01' });
    });

    it('does not stop the same dates on a different vehicle', async () => {
      const owner = await newUser();
      const [a, b] = await Promise.all([newVehicle(owner), newVehicle(owner)]);
      await rawBooking(a, owner, '2040-11-01', '2040-11-05');
      await rawBooking(b, owner, '2040-11-01', '2040-11-05');
    });
  });
});
