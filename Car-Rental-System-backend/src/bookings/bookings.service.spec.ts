import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';

import { BookingsService } from './bookings.service';
import {
  Booking,
  BookingPaymentStatus,
  BookingStatus,
} from '../database/entities/booking.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../database/entities/notification.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { User } from '../database/entities/user.entity';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const VEHICLE_ID = '22222222-2222-2222-2222-222222222222';

/** A date `days` from today, as the ISO date string the API accepts. */
function daysFromNow(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

describe('BookingsService.create', () => {
  let service: BookingsService;
  let savedBooking: Partial<Booking> | undefined;
  let conflictToReturn: Partial<Booking> | null;
  let vehicleToReturn: Partial<Vehicle> | null;
  let lockUsed: unknown;
  let saveError: Error | undefined;
  let notificationsCreated: {
    input: Record<string, unknown>;
    manager: unknown;
  }[];

  beforeEach(async () => {
    savedBooking = undefined;
    conflictToReturn = null;
    lockUsed = undefined;
    saveError = undefined;
    notificationsCreated = [];
    vehicleToReturn = {
      id: VEHICLE_ID,
      price_per_day: 250,
      available: true,
    } as Partial<Vehicle>;

    const queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn(async () => conflictToReturn),
    };

    const manager = {
      findOne: jest.fn(
        async (_entity: unknown, options: { lock?: unknown }) => {
          lockUsed = options.lock;
          return vehicleToReturn;
        },
      ),
      createQueryBuilder: jest.fn(() => queryBuilder),
      create: jest.fn((_entity: unknown, data: Partial<Booking>) => data),
      save: jest.fn(async (_entity: unknown, data: Partial<Booking>) => {
        if (saveError) throw saveError;
        savedBooking = data;
        return { ...data, id: 'booking-1' };
      }),
      findOneOrFail: jest.fn(async () => ({
        ...savedBooking,
        id: 'booking-1',
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: getRepositoryToken(Booking), useValue: {} },
        { provide: getRepositoryToken(Vehicle), useValue: {} },
        {
          provide: getRepositoryToken(User),
          useValue: { findOne: jest.fn(async () => ({ id: USER_ID })) },
        },
        {
          provide: NotificationsService,
          useValue: {
            create: jest.fn(
              async (
                input: Record<string, unknown>,
                passedManager: unknown,
              ) => {
                notificationsCreated.push({ input, manager: passedManager });
                return {};
              },
            ),
          },
        },
        {
          provide: DataSource,
          useValue: {
            transaction: jest.fn(
              async (work: (m: unknown) => Promise<unknown>) => work(manager),
            ),
          },
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  describe('database overlap constraint', () => {
    const request = () => ({
      vehicle_id: VEHICLE_ID,
      start_date: daysFromNow(2),
      end_date: daysFromNow(4),
    });

    it('reports an exclusion violation as the same ConflictException as the app-level check', async () => {
      // What node-postgres surfaces when bookings_no_overlap rejects an insert.
      saveError = Object.assign(
        new QueryFailedError(
          'INSERT',
          [],
          new Error(
            'conflicting key value violates exclusion constraint "bookings_no_overlap"',
          ),
        ),
        {
          code: '23P01',
          constraint: 'bookings_no_overlap',
        },
      );

      const attempt = service.create(request(), USER_ID);

      await expect(attempt).rejects.toBeInstanceOf(ConflictException);
      await expect(attempt).rejects.toThrow(
        'The vehicle is already booked for the selected dates',
      );
    });

    it('does not disguise other database errors as conflicts', async () => {
      saveError = Object.assign(
        new QueryFailedError('INSERT', [], new Error('boom')),
        {
          code: '23503',
        },
      );

      await expect(service.create(request(), USER_ID)).rejects.toBeInstanceOf(
        QueryFailedError,
      );
    });
  });

  describe('pricing', () => {
    it('prices the booking from the stored daily rate, not from the request', async () => {
      await service.create(
        {
          vehicle_id: VEHICLE_ID,
          start_date: daysFromNow(1),
          end_date: daysFromNow(4),
          // A caller cannot smuggle a price in — the DTO drops unknown properties and
          // the service never reads one.
          total_price: 0,
        } as never,
        USER_ID,
      );

      // 3 days at 250 a day.
      expect(savedBooking?.total_price).toBe(750);
    });

    it('charges at least one day for a same-length rental', async () => {
      await service.create(
        {
          vehicle_id: VEHICLE_ID,
          start_date: daysFromNow(2),
          end_date: daysFromNow(3),
        },
        USER_ID,
      );

      expect(savedBooking?.total_price).toBe(250);
    });

    it('starts a booking unpaid and pending', async () => {
      await service.create(
        {
          vehicle_id: VEHICLE_ID,
          start_date: daysFromNow(1),
          end_date: daysFromNow(2),
        },
        USER_ID,
      );

      expect(savedBooking?.status).toBe(BookingStatus.PENDING);
      expect(savedBooking?.payment_status).toBe(BookingPaymentStatus.PENDING);
    });
  });

  describe('whole-day pricing and storage', () => {
    const create = (start_date: string, end_date: string) =>
      service.create({ vehicle_id: VEHICLE_ID, start_date, end_date }, USER_ID);

    it('charges per calendar day, not per 24 hours of elapsed time', async () => {
      // 22:00 on the 10th to 02:00 on the 12th is 28 hours, which rounded to one
      // day, but the vehicle is out across two nights.
      await create('2040-03-10T22:00:00Z', '2040-03-12T02:00:00Z');
      expect(savedBooking?.total_price).toBe(500);
    });

    it('stores the date the client sent, not a time-zone shifted one', async () => {
      await create('2040-03-10T00:30:00+03:00', '2040-03-12T00:30:00+03:00');
      expect(savedBooking?.start_date).toBe('2040-03-10');
      expect(savedBooking?.end_date).toBe('2040-03-12');
    });

    it.each(['America/New_York', 'Europe/London', 'Pacific/Auckland', 'UTC'])(
      'prices a rental across a clock change correctly in %s',
      async (zone) => {
        const original = process.env.TZ;
        process.env.TZ = zone;
        try {
          // Spans the US spring-forward on 2040-03-11; elapsed time is 47 hours there.
          await create('2040-03-10', '2040-03-12');
          expect(savedBooking?.total_price).toBe(500);
          expect(savedBooking?.start_date).toBe('2040-03-10');
          // Spans the US fall-back on 2040-11-04; elapsed time is 49 hours there.
          await create('2040-11-03', '2040-11-05');
          expect(savedBooking?.total_price).toBe(500);
        } finally {
          if (original === undefined) delete process.env.TZ;
          else process.env.TZ = original;
        }
      },
    );

    it('prices a one-night rental at one day', async () => {
      await create('2040-06-01', '2040-06-02');
      expect(savedBooking?.total_price).toBe(250);
    });

    it('rejects an end date that is the same day as the start, even with a later time', async () => {
      const attempt = create('2040-06-01T08:00:00Z', '2040-06-01T18:00:00Z');
      await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
      await expect(attempt).rejects.toThrow(
        'end_date must be after start_date',
      );
    });

    it('rejects an end date before the start date with that reason', async () => {
      await expect(create('2040-06-05', '2040-06-01')).rejects.toThrow(
        'end_date must be after start_date',
      );
    });

    it('rejects a date that does not exist', async () => {
      await expect(create('2040-02-30', '2040-03-02')).rejects.toThrow(
        'valid calendar date',
      );
    });
  });

  describe('date validation', () => {
    it('rejects an end date on or before the start date', async () => {
      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(5),
            end_date: daysFromNow(5),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(5),
            end_date: daysFromNow(2),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a start date in the past', async () => {
      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(-1),
            end_date: daysFromNow(3),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('availability', () => {
    it('locks the vehicle row before checking for conflicts', async () => {
      await service.create(
        {
          vehicle_id: VEHICLE_ID,
          start_date: daysFromNow(1),
          end_date: daysFromNow(2),
        },
        USER_ID,
      );

      // Without the row lock, two concurrent requests can both pass the overlap
      // check before either has inserted, and the vehicle gets double-booked.
      expect(lockUsed).toEqual({ mode: 'pessimistic_write' });
    });

    it('refuses dates that overlap an existing booking', async () => {
      conflictToReturn = { id: 'existing-booking' };

      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(1),
            end_date: daysFromNow(4),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses a vehicle that is marked unavailable', async () => {
      vehicleToReturn = {
        id: VEHICLE_ID,
        price_per_day: 250,
        available: false,
      } as Partial<Vehicle>;

      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(1),
            end_date: daysFromNow(2),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('records a notification inside the booking transaction', async () => {
      await service.create(
        {
          vehicle_id: VEHICLE_ID,
          start_date: daysFromNow(1),
          end_date: daysFromNow(2),
        },
        USER_ID,
      );

      expect(notificationsCreated).toHaveLength(1);
      expect(notificationsCreated[0].input).toMatchObject({
        userId: USER_ID,
        type: NotificationType.BOOKING_CREATED,
      });
      // Passing the transaction manager is what keeps a rolled-back booking from
      // leaving behind a notification saying it worked.
      expect(notificationsCreated[0].manager).toBeDefined();
    });

    it('records no notification when the booking is rejected', async () => {
      conflictToReturn = { id: 'existing-booking' };

      await service
        .create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(1),
            end_date: daysFromNow(4),
          },
          USER_ID,
        )
        .catch(() => null);

      expect(notificationsCreated).toHaveLength(0);
    });

    it('reports a missing vehicle as not found', async () => {
      vehicleToReturn = null;

      await expect(
        service.create(
          {
            vehicle_id: VEHICLE_ID,
            start_date: daysFromNow(1),
            end_date: daysFromNow(2),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

describe('BookingsService.updateStatus', () => {
  const OWNER_ID = '33333333-3333-3333-3333-333333333333';
  let service: BookingsService;

  beforeEach(async () => {
    // Shaped like findOne's result: the vehicle is loaded, its owner is not.
    const booking = {
      id: 'booking-1',
      status: BookingStatus.PENDING,
      vehicle: { id: VEHICLE_ID, owner_id: OWNER_ID },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: {
            findOne: jest.fn(async () => ({ ...booking })),
            save: jest.fn(async (data: Partial<Booking>) => data),
          },
        },
        { provide: getRepositoryToken(Vehicle), useValue: {} },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: NotificationsService, useValue: {} },
        { provide: DataSource, useValue: {} },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  const confirm = (userId: string, isAdmin = false) =>
    service.updateStatus('booking-1', BookingStatus.CONFIRMED, userId, isAdmin);

  it('lets an admin change the status', async () => {
    await expect(confirm(USER_ID, true)).resolves.toMatchObject({
      status: BookingStatus.CONFIRMED,
    });
  });

  it("lets the vehicle's owner change the status", async () => {
    await expect(confirm(OWNER_ID)).resolves.toMatchObject({
      status: BookingStatus.CONFIRMED,
    });
  });

  it('refuses anyone else', async () => {
    await expect(confirm(USER_ID)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
