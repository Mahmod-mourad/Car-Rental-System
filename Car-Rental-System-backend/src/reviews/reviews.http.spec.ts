import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { QueryFailedError } from 'typeorm';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';
import { Review } from '../database/entities/review.entity';
import { Booking, BookingStatus } from '../database/entities/booking.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { createHttpTestApp, httpServer } from '../testing/http-test-app';

const BOOKING_ID = '33333333-3333-4333-8333-333333333333';
const VEHICLE_ID = '22222222-2222-4222-8222-222222222222';
const REVIEW_ID = '55555555-5555-4555-8555-555555555555';
const AUTHOR = 'author-customer';
const OWNER_AGENT = 'owner-agent';

const profile = { first_name: 'Nour', last_name: 'Hassan' };
const storedReview = () => ({
  id: REVIEW_ID,
  rating: 4,
  comment: 'Great car',
  response: null,
  created_at: new Date('2040-01-01'),
  updated_at: null,
  user_id: AUTHOR,
  vehicle_id: VEHICLE_ID,
  booking_id: BOOKING_ID,
  user: { id: AUTHOR, email: 'nour@example.com', profile },
  vehicle: {
    id: VEHICLE_ID,
    make: 'Toyota',
    model: 'Corolla',
    owner_id: OWNER_AGENT,
  },
});

describe('Reviews (HTTP, real guards)', () => {
  let app: INestApplication;
  let tokenFor: (role: UserRole, userId?: string) => string;
  const reviews = {
    findOne: jest.fn(),
    create: jest.fn((x: object) => x),
    save: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const bookings = { findOne: jest.fn() };
  const vehicles = { update: jest.fn() };
  const queryBuilder = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getRawOne: jest.fn(),
  };

  beforeAll(async () => {
    ({ app, tokenFor } = await createHttpTestApp({
      controller: ReviewsController,
      providers: [
        ReviewsService,
        { provide: getRepositoryToken(Review), useValue: reviews },
        { provide: getRepositoryToken(Booking), useValue: bookings },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: getRepositoryToken(Vehicle), useValue: vehicles },
      ],
    }));
  });
  afterAll(() => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    reviews.createQueryBuilder.mockReturnValue(queryBuilder);
    queryBuilder.getMany.mockResolvedValue([storedReview()]);
    queryBuilder.getRawOne.mockResolvedValue({ average: '4', count: '1' });
    reviews.findOne.mockResolvedValue(storedReview());
    reviews.save.mockImplementation((r: object) =>
      Promise.resolve({ id: REVIEW_ID, ...r }),
    );
    bookings.findOne.mockResolvedValue({
      id: BOOKING_ID,
      status: BookingStatus.COMPLETED,
      user: { id: AUTHOR },
      vehicle: { id: VEHICLE_ID },
    });
  });

  const as = (role: UserRole, id: string) => `Bearer ${tokenFor(role, id)}`;
  const server = () => httpServer(app);

  describe('public reads', () => {
    it('lists reviews with no token and never exposes an email', async () => {
      const res = await request(server())
        .get(`/reviews?vehicleId=${VEHICLE_ID}`)
        .expect(200);
      const body = res.body as Array<{ user_name: string }>;
      expect(body[0].user_name).toBe('Nour H.');
      expect(JSON.stringify(res.body)).not.toContain('nour@example.com');
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'review.vehicle_id = :vehicleId',
        {
          vehicleId: VEHICLE_ID,
        },
      );
    });

    it('shows "Customer", not the email, when the reviewer has no profile name', async () => {
      queryBuilder.getMany.mockResolvedValue([
        {
          ...storedReview(),
          user: { id: AUTHOR, email: 'nour@example.com', profile: null },
        },
      ]);
      const res = await request(server()).get('/reviews').expect(200);
      expect((res.body as Array<{ user_name: string }>)[0].user_name).toBe(
        'Customer',
      );
      expect(JSON.stringify(res.body)).not.toContain('nour@example.com');
    });

    it('reads one review with no token', async () => {
      const res = await request(server())
        .get(`/reviews/${REVIEW_ID}`)
        .expect(200);
      expect(JSON.stringify(res.body)).not.toContain('nour@example.com');
    });

    it('rejects a vehicleId that is not a UUID', async () => {
      const res = await request(server())
        .get('/reviews?vehicleId=nope')
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('uuid');
    });
  });

  describe('POST /reviews', () => {
    const body = { booking_id: BOOKING_ID, rating: 5, comment: 'Loved it' };

    it('needs a token', async () => {
      await request(server()).post('/reviews').send(body).expect(401);
    });

    it.each([UserRole.AGENT, UserRole.ADMIN, UserRole.OWNER])(
      'refuses a %s at the role guard',
      async (role) => {
        const res = await request(server())
          .post('/reviews')
          .set('Authorization', as(role, 'x'))
          .send(body)
          .expect(403);
        expect(res.body).toMatchObject({ message: 'Insufficient permissions' });
        expect(reviews.save).not.toHaveBeenCalled();
      },
    );

    it('lets the customer who completed the booking review it', async () => {
      reviews.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue(storedReview());
      await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send(body)
        .expect(201);
      expect(reviews.save).toHaveBeenCalledTimes(1);
      expect(vehicles.update).toHaveBeenCalledWith(
        VEHICLE_ID,
        expect.anything(),
      );
    });

    it("refuses a customer reviewing someone else's booking", async () => {
      const res = await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, 'intruder'))
        .send(body)
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You can only review your own bookings',
      });
      expect(reviews.save).not.toHaveBeenCalled();
    });

    it.each([
      BookingStatus.PENDING,
      BookingStatus.CONFIRMED,
      BookingStatus.ACTIVE,
      BookingStatus.CANCELLED,
    ])('refuses a %s booking', async (status) => {
      bookings.findOne.mockResolvedValue({
        id: BOOKING_ID,
        status,
        user: { id: AUTHOR },
        vehicle: { id: VEHICLE_ID },
      });
      const res = await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send(body)
        .expect(400);
      expect(res.body).toMatchObject({
        message: 'You can only review completed bookings',
      });
    });

    it('refuses a second review of the same booking', async () => {
      reviews.findOne.mockResolvedValue(storedReview());
      const res = await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send(body)
        .expect(400);
      expect(res.body).toMatchObject({
        message: 'You have already reviewed this booking',
      });
    });

    it('answers a unique-constraint race the same way as the lookup does', async () => {
      reviews.findOne.mockResolvedValueOnce(null);
      reviews.save.mockRejectedValue(
        Object.assign(
          new QueryFailedError('INSERT', [], new Error('duplicate key')),
          { code: '23505' },
        ),
      );
      const res = await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send(body)
        .expect(400);
      expect(res.body).toMatchObject({
        message: 'You have already reviewed this booking',
      });
    });

    it.each([0, 6, 3.5, '5'])('rejects rating %p', async (rating) => {
      const res = await request(server())
        .post('/reviews')
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send({ ...body, rating })
        .expect(400);
      expect(JSON.stringify(res.body)).toMatch(
        /rating must (not be (less|greater)|be an integer)/,
      );
    });
  });

  describe('PATCH /reviews/:id', () => {
    it('lets the author edit', async () => {
      await request(server())
        .patch(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send({ rating: 2, comment: 'Changed my mind' })
        .expect(200);
      expect(reviews.save).toHaveBeenCalledWith(
        expect.objectContaining({ rating: 2 }),
      );
    });

    it('refuses another customer', async () => {
      const res = await request(server())
        .patch(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.CUSTOMER, 'intruder'))
        .send({ rating: 1 })
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You are not authorized to update this review',
      });
      expect(reviews.save).not.toHaveBeenCalled();
    });

    it('refuses an admin: moderation is deleting, not rewriting', async () => {
      await request(server())
        .patch(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.ADMIN, 'some-admin'))
        .send({ comment: 'edited by admin' })
        .expect(403);
      expect(reviews.save).not.toHaveBeenCalled();
    });

    it('will not re-point a review at another booking', async () => {
      const res = await request(server())
        .patch(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send({ booking_id: BOOKING_ID })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain(
        'property booking_id should not exist',
      );
    });
  });

  describe('DELETE /reviews/:id', () => {
    it('lets the author delete', async () => {
      await request(server())
        .delete(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .expect(204);
      expect(reviews.remove).toHaveBeenCalled();
    });

    it('lets an admin delete any review', async () => {
      await request(server())
        .delete(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.ADMIN, 'some-admin'))
        .expect(204);
      expect(reviews.remove).toHaveBeenCalled();
    });

    it('refuses another customer', async () => {
      const res = await request(server())
        .delete(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.CUSTOMER, 'intruder'))
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You are not authorized to delete this review',
      });
      expect(reviews.remove).not.toHaveBeenCalled();
    });

    it('refuses an agent at the role guard', async () => {
      await request(server())
        .delete(`/reviews/${REVIEW_ID}`)
        .set('Authorization', as(UserRole.AGENT, OWNER_AGENT))
        .expect(403);
    });
  });

  describe('POST /reviews/:id/response', () => {
    const reply = { comment: 'Thank you!' };

    it("lets the vehicle's owner reply", async () => {
      await request(server())
        .post(`/reviews/${REVIEW_ID}/response`)
        .set('Authorization', as(UserRole.AGENT, OWNER_AGENT))
        .send(reply)
        .expect(200);
      expect(reviews.save).toHaveBeenCalledWith(
        expect.objectContaining({
          response: expect.objectContaining({ comment: 'Thank you!' }),
        }),
      );
    });

    it('lets an admin reply', async () => {
      await request(server())
        .post(`/reviews/${REVIEW_ID}/response`)
        .set('Authorization', as(UserRole.ADMIN, 'some-admin'))
        .send(reply)
        .expect(200);
    });

    it('refuses an agent who does not own the vehicle', async () => {
      const res = await request(server())
        .post(`/reviews/${REVIEW_ID}/response`)
        .set('Authorization', as(UserRole.AGENT, 'other-agent'))
        .send(reply)
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'Only the vehicle owner can respond to reviews',
      });
      expect(reviews.save).not.toHaveBeenCalled();
    });

    it('refuses a customer at the role guard', async () => {
      await request(server())
        .post(`/reviews/${REVIEW_ID}/response`)
        .set('Authorization', as(UserRole.CUSTOMER, AUTHOR))
        .send(reply)
        .expect(403);
    });

    it('rejects an empty reply', async () => {
      const res = await request(server())
        .post(`/reviews/${REVIEW_ID}/response`)
        .set('Authorization', as(UserRole.AGENT, OWNER_AGENT))
        .send({ comment: '' })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('comment should not be empty');
    });
  });
});
