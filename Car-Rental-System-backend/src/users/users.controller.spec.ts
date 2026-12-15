import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../database/entities/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * HTTP-level authorization tests for the users controller.
 *
 * Authentication is faked (the caller is read from the x-test-user header) but
 * the real RolesGuard and the real ValidationPipe settings from main.ts are in
 * play, so these tests exercise the same authorization path production does.
 */

const ADMIN_ID = '00000000-0000-4000-8000-000000000001';
const CUSTOMER_ID = '00000000-0000-4000-8000-000000000002';
const OTHER_ID = '00000000-0000-4000-8000-000000000003';

class HeaderAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const raw = req.headers['x-test-user'];
    if (typeof raw !== 'string') return false;
    req.user = JSON.parse(raw) as AuthenticatedRequest['user'];
    return true;
  }
}

const asUser = (userId: string, role: UserRole) =>
  JSON.stringify({ userId, email: `${userId}@example.com`, role });

describe('UsersController authorization', () => {
  let app: INestApplication;
  const http = () => app.getHttpServer() as App;
  const usersService = {
    create: jest.fn(),
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersService },
        // Same order as AppModule: authenticate first, then check roles.
        { provide: APP_GUARD, useClass: HeaderAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(HeaderAuthGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    usersService.findOne.mockImplementation((id: string) =>
      Promise.resolve({ id, email: `${id}@example.com` }),
    );
    usersService.update.mockImplementation((id: string, dto: object) =>
      Promise.resolve({ id, ...dto }),
    );
  });

  describe('PATCH /users/:id', () => {
    it('does not let a customer promote themselves to admin', async () => {
      const res = await request(http())
        .patch(`/users/${CUSTOMER_ID}`)
        .set('x-test-user', asUser(CUSTOMER_ID, UserRole.CUSTOMER))
        .send({ role: UserRole.ADMIN })
        .expect(403);

      // Rejected for the right reason: authenticated, but the wrong role.
      expect((res.body as { message: string }).message).toBe(
        'Insufficient permissions',
      );

      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('does not let a customer edit someone else', async () => {
      await request(http())
        .patch(`/users/${OTHER_ID}`)
        .set('x-test-user', asUser(CUSTOMER_ID, UserRole.CUSTOMER))
        .send({ role: UserRole.CUSTOMER })
        .expect(403);

      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('lets an admin change a role', async () => {
      await request(http())
        .patch(`/users/${OTHER_ID}`)
        .set('x-test-user', asUser(ADMIN_ID, UserRole.ADMIN))
        .send({ role: UserRole.AGENT })
        .expect(200);

      expect(usersService.update).toHaveBeenCalledWith(OTHER_ID, {
        role: UserRole.AGENT,
      });
    });

    it('rejects fields the endpoint does not own, even from an admin', async () => {
      await request(http())
        .patch(`/users/${OTHER_ID}`)
        .set('x-test-user', asUser(ADMIN_ID, UserRole.ADMIN))
        .send({ password: 'changed-by-mass-assignment' })
        .expect(400);

      expect(usersService.update).not.toHaveBeenCalled();
    });
  });

  describe('GET /users/:id', () => {
    it('lets a customer read their own record', async () => {
      await request(http())
        .get(`/users/${CUSTOMER_ID}`)
        .set('x-test-user', asUser(CUSTOMER_ID, UserRole.CUSTOMER))
        .expect(200);
    });

    it('does not let a customer read another user', async () => {
      const res = await request(http())
        .get(`/users/${OTHER_ID}`)
        .set('x-test-user', asUser(CUSTOMER_ID, UserRole.CUSTOMER))
        .expect(403);

      expect((res.body as { message: string }).message).toBe(
        'You can only view your own account',
      );

      expect(usersService.findOne).not.toHaveBeenCalled();
    });

    it('lets an admin read any user', async () => {
      await request(http())
        .get(`/users/${OTHER_ID}`)
        .set('x-test-user', asUser(ADMIN_ID, UserRole.ADMIN))
        .expect(200);
    });
  });
});
