import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';
import { Vehicle } from '../database/entities/vehicle.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { createHttpTestApp, httpServer } from '../testing/http-test-app';

const VEHICLE_ID = '22222222-2222-2222-2222-222222222222';
const OWNER_ID = 'owner-agent';

const users: Record<string, { id: string; role: UserRole }> = {
  [OWNER_ID]: { id: OWNER_ID, role: UserRole.AGENT },
  'other-agent': { id: 'other-agent', role: UserRole.AGENT },
  'some-admin': { id: 'some-admin', role: UserRole.ADMIN },
  'some-customer': { id: 'some-customer', role: UserRole.CUSTOMER },
};

describe('Vehicles authorization (HTTP)', () => {
  let app: INestApplication;
  let tokenFor: (role: UserRole, userId?: string) => string;
  const vehicleFindOne = jest.fn();
  const vehicleSave = jest.fn((v: unknown) => Promise.resolve(v));
  const vehicleRemove = jest.fn(() => Promise.resolve());
  const vehicleFind = jest.fn();

  beforeAll(async () => {
    ({ app, tokenFor } = await createHttpTestApp({
      controller: VehiclesController,
      providers: [
        VehiclesService,
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            findOne: vehicleFindOne,
            save: vehicleSave,
            remove: vehicleRemove,
            find: vehicleFind,
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: ({ where }: { where: { id: string } }) =>
              Promise.resolve(users[where.id] ?? null),
          },
        },
      ],
    }));
  });

  afterAll(() => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    vehicleFindOne.mockResolvedValue({
      id: VEHICLE_ID,
      owner_id: OWNER_ID,
      owner: { id: OWNER_ID, email: 'agent@example.com', role: UserRole.AGENT },
      available: true,
    });
  });

  const as = (userId: string) =>
    `Bearer ${tokenFor(users[userId].role, userId)}`;

  describe('PATCH /vehicles/:id', () => {
    it('refuses a customer at the role guard', async () => {
      const res = await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('some-customer'))
        .send({ price_per_day: 1 })
        .expect(403);
      expect(res.body).toMatchObject({ message: 'Insufficient permissions' });
      expect(vehicleSave).not.toHaveBeenCalled();
    });

    it('refuses an agent who does not own the vehicle', async () => {
      const res = await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('other-agent'))
        .send({ price_per_day: 1 })
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You are not authorized to update this vehicle',
      });
      expect(vehicleSave).not.toHaveBeenCalled();
    });

    it('lets the owner update', async () => {
      await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as(OWNER_ID))
        .send({ price_per_day: 99 })
        .expect(200);
      expect(vehicleSave).toHaveBeenCalledTimes(1);
    });

    it('lets an admin update a vehicle they do not own', async () => {
      await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('some-admin'))
        .send({ price_per_day: 99 })
        .expect(200);
      expect(vehicleSave).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /vehicles/:id', () => {
    it('refuses a customer at the role guard', async () => {
      await request(httpServer(app))
        .delete(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('some-customer'))
        .expect(403);
      expect(vehicleRemove).not.toHaveBeenCalled();
    });

    it('refuses an agent who does not own the vehicle', async () => {
      const res = await request(httpServer(app))
        .delete(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('other-agent'))
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You do not have permission to delete this vehicle',
      });
      expect(vehicleRemove).not.toHaveBeenCalled();
    });

    it('lets the owner and an admin delete', async () => {
      await request(httpServer(app))
        .delete(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as(OWNER_ID))
        .expect(200);
      await request(httpServer(app))
        .delete(`/vehicles/${VEHICLE_ID}`)
        .set('Authorization', as('some-admin'))
        .expect(200);
      expect(vehicleRemove).toHaveBeenCalledTimes(2);
    });
  });

  describe('PATCH /vehicles/:id/availability', () => {
    it('refuses an agent who does not own the vehicle', async () => {
      const res = await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}/availability`)
        .set('Authorization', as('other-agent'))
        .send({ available: false })
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'You are not authorized to update this vehicle',
      });
    });

    it('rejects a non-boolean value instead of saving it', async () => {
      const res = await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}/availability`)
        .set('Authorization', as(OWNER_ID))
        .send({ available: 'nope' })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('available must be a boolean');
      expect(vehicleSave).not.toHaveBeenCalled();
    });

    it('lets the owner change availability', async () => {
      await request(httpServer(app))
        .patch(`/vehicles/${VEHICLE_ID}/availability`)
        .set('Authorization', as(OWNER_ID))
        .send({ available: false })
        .expect(200);
      expect(vehicleSave).toHaveBeenCalledWith(
        expect.objectContaining({ available: false }),
      );
    });
  });

  describe('public reads do not expose the owner account', () => {
    it('GET /vehicles/:id does not load or return the owner user', async () => {
      vehicleFindOne.mockImplementation((options: { relations?: string[] }) =>
        Promise.resolve({
          id: VEHICLE_ID,
          owner_id: OWNER_ID,
          ...(options.relations?.includes('owner')
            ? { owner: { id: OWNER_ID, email: 'agent@example.com' } }
            : {}),
        }),
      );
      const res = await request(httpServer(app))
        .get(`/vehicles/${VEHICLE_ID}`)
        .expect(200);
      expect(JSON.stringify(res.body)).not.toContain('agent@example.com');
    });

    it('GET /vehicles/featured does not load the owner user', async () => {
      vehicleFind.mockResolvedValue([]);
      await request(httpServer(app)).get('/vehicles/featured').expect(200);
      const [options] = vehicleFind.mock.calls[0] as [{ relations: string[] }];
      expect(options.relations).not.toContain('owner');
    });

    it('GET /vehicles/latest does not load the owner user', async () => {
      vehicleFind.mockResolvedValue([]);
      await request(httpServer(app)).get('/vehicles/latest').expect(200);
      const [options] = vehicleFind.mock.calls[0] as [{ relations: string[] }];
      expect(options.relations).not.toContain('owner');
    });
  });
});
