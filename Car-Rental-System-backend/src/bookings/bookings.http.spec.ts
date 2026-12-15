import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource, FindManyOptions, Not } from 'typeorm';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { Booking, BookingStatus } from '../database/entities/booking.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { createHttpTestApp, httpServer } from '../testing/http-test-app';

const VEHICLE_ID = '22222222-2222-2222-2222-222222222222';

/** A booking row as the database would return it, other customer's PII included. */
const storedBooking = {
  id: 'b1',
  start_date: new Date('2030-01-10'),
  end_date: new Date('2030-01-15'),
  status: BookingStatus.CONFIRMED,
  total_price: 500,
  notes: 'private note for the agent',
  driver_license: 'LIC-123456',
  user: {
    id: 'other-user',
    email: 'victim@example.com',
    role: UserRole.CUSTOMER,
    profile: { first_name: 'Victim', phone: '+201000000000' },
  },
};

describe('GET /bookings/vehicle/:vehicleId (HTTP)', () => {
  let app: INestApplication;
  let tokenFor: (role: UserRole, userId?: string) => string;
  const find = jest.fn<Promise<unknown[]>, [FindManyOptions<Booking>]>();

  beforeAll(async () => {
    ({ app, tokenFor } = await createHttpTestApp({
      controller: BookingsController,
      providers: [
        BookingsService,
        { provide: getRepositoryToken(Booking), useValue: { find } },
        { provide: getRepositoryToken(Vehicle), useValue: {} },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: DataSource, useValue: {} },
        { provide: NotificationsService, useValue: {} },
      ],
    }));
  });

  afterAll(() => app.close());

  beforeEach(() => {
    find.mockReset();
    find.mockResolvedValue([storedBooking]);
  });

  it('rejects an unauthenticated request', async () => {
    await request(httpServer(app))
      .get(`/bookings/vehicle/${VEHICLE_ID}`)
      .expect(401);
  });

  it.each([UserRole.CUSTOMER, UserRole.AGENT, UserRole.OWNER, UserRole.USER])(
    "gives a %s only the booked date ranges, never another user's data",
    async (role) => {
      const res = await request(httpServer(app))
        .get(`/bookings/vehicle/${VEHICLE_ID}`)
        .set('Authorization', `Bearer ${tokenFor(role)}`)
        .expect(200);

      expect(res.body).toEqual([
        {
          start_date: '2030-01-10T00:00:00.000Z',
          end_date: '2030-01-15T00:00:00.000Z',
        },
      ]);
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('victim@example.com');
      expect(raw).not.toContain('LIC-123456');
      expect(raw).not.toContain('+201000000000');
      expect(raw).not.toContain('private note');
    },
  );

  it('does not even load the user relation for a non-admin', async () => {
    await request(httpServer(app))
      .get(`/bookings/vehicle/${VEHICLE_ID}`)
      .set('Authorization', `Bearer ${tokenFor(UserRole.CUSTOMER)}`)
      .expect(200);

    const [options] = find.mock.calls[0];
    expect(options.relations).toBeUndefined();
  });

  it('leaves cancelled bookings out of the occupied ranges', async () => {
    await request(httpServer(app))
      .get(`/bookings/vehicle/${VEHICLE_ID}`)
      .set('Authorization', `Bearer ${tokenFor(UserRole.CUSTOMER)}`)
      .expect(200);

    const [options] = find.mock.calls[0];
    const where = options.where as { status: unknown };
    expect(where.status).toEqual(Not(BookingStatus.CANCELLED));
  });

  it('still gives an admin the full booking records', async () => {
    const res = await request(httpServer(app))
      .get(`/bookings/vehicle/${VEHICLE_ID}`)
      .set('Authorization', `Bearer ${tokenFor(UserRole.ADMIN)}`)
      .expect(200);

    expect((res.body as Array<{ user: { email: string } }>)[0].user.email).toBe(
      'victim@example.com',
    );
  });
});
