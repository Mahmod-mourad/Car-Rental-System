import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { Booking, BookingStatus } from '../database/entities/booking.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { createHttpTestApp, httpServer } from '../testing/http-test-app';

const BOOKING_ID = '33333333-3333-3333-3333-333333333333';
const OTHER_VEHICLE = '44444444-4444-4444-4444-444444444444';

describe('PATCH /bookings/:id (HTTP)', () => {
  let app: INestApplication;
  let tokenFor: (role: UserRole, userId?: string) => string;
  const findOne = jest.fn();
  const save = jest.fn((b: unknown) => Promise.resolve(b));

  const stored = (status = BookingStatus.CONFIRMED) => ({
    id: BOOKING_ID,
    status,
    total_price: 500,
    start_date: '2040-01-10',
    end_date: '2040-01-12',
    notes: null,
    user: { id: 'owner-user' },
    vehicle: { id: 'v1', owner_id: 'agent' },
  });

  beforeAll(async () => {
    ({ app, tokenFor } = await createHttpTestApp({
      controller: BookingsController,
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: { findOne, save },
        },
        { provide: getRepositoryToken(Vehicle), useValue: {} },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: DataSource, useValue: {} },
        { provide: NotificationsService, useValue: {} },
      ],
    }));
  });

  afterAll(() => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    findOne.mockResolvedValue(stored());
  });

  const patch = (body: object, userId = 'owner-user') =>
    request(httpServer(app))
      .patch(`/bookings/${BOOKING_ID}`)
      .set('Authorization', `Bearer ${tokenFor(UserRole.CUSTOMER, userId)}`)
      .send(body);

  it('lets the booker edit notes and locations', async () => {
    await patch({
      notes: 'child seat please',
      pickup_location: 'Zamalek',
    }).expect(200);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        notes: 'child seat please',
        pickup_location: 'Zamalek',
      }),
    );
  });

  it('refuses to move a booking to another vehicle', async () => {
    const res = await patch({ vehicle_id: OTHER_VEHICLE }).expect(400);
    expect(JSON.stringify(res.body)).toContain(
      'property vehicle_id should not exist',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it.each(['start_date', 'end_date'])(
    'refuses to change %s, which would keep the old price',
    async (field) => {
      const res = await patch({ [field]: '2040-03-01' }).expect(400);
      expect(JSON.stringify(res.body)).toContain(
        `property ${field} should not exist`,
      );
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('refuses another customer', async () => {
    const res = await patch({ notes: 'x' }, 'someone-else').expect(403);
    expect(res.body).toMatchObject({
      message: 'You are not authorized to update this booking',
    });
    expect(save).not.toHaveBeenCalled();
  });

  it.each([BookingStatus.CANCELLED, BookingStatus.COMPLETED])(
    'refuses to edit a %s booking',
    async (status) => {
      findOne.mockResolvedValue(stored(status));
      const res = await patch({ notes: 'x' }).expect(400);
      expect(res.body).toMatchObject({
        message: `A ${status} booking can no longer be edited`,
      });
      expect(save).not.toHaveBeenCalled();
    },
  );
});
