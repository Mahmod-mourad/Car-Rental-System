import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Not, QueryFailedError, Repository } from 'typeorm';
import {
  Booking,
  BookingStatus,
  BookingPaymentStatus,
} from '../database/entities/booking.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { User } from '../database/entities/user.entity';
import { CreateBookingDto } from './dto/create-booking.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../database/entities/notification.entity';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { calendarDate, calendarDaysBetween, todayUtc } from './calendar-days';

const OVERLAP_MESSAGE = 'The vehicle is already booked for the selected dates';

/** Postgres SQLSTATE for exclusion_violation, raised by bookings_no_overlap. */
const EXCLUSION_VIOLATION = '23P01';

function isOverlapViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const code =
    (error as { code?: string }).code ??
    (error.driverError as { code?: string } | undefined)?.code;
  return code === EXCLUSION_VIOLATION;
}

export interface BookingSearchOptions {
  userId?: string;
  vehicleId?: string;
  status?: BookingStatus;
  paymentStatus?: BookingPaymentStatus;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private bookingsRepository: Repository<Booking>,
    @InjectRepository(Vehicle)
    private vehiclesRepository: Repository<Vehicle>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private dataSource: DataSource,
    private notificationsService: NotificationsService,
  ) {}

  async create(
    createBookingDto: CreateBookingDto,
    userId: string,
  ): Promise<Booking> {
    const {
      vehicle_id,
      start_date,
      end_date,
      notes,
      pickup_location,
      return_location,
      driver_license,
    } = createBookingDto;

    // Bookings are for whole calendar days. The dates are read from the request
    // text and kept as 'YYYY-MM-DD' strings all the way to the `date` columns, so
    // neither the server's time zone nor a daylight-saving change can move them.
    let startDate: string;
    let endDate: string;
    try {
      startDate = calendarDate(start_date);
      endDate = calendarDate(end_date);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    const days = calendarDaysBetween(startDate, endDate);
    if (days < 1) {
      throw new BadRequestException('end_date must be after start_date');
    }

    if (startDate < todayUtc()) {
      throw new BadRequestException('start_date cannot be in the past');
    }

    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Everything below runs in one transaction. The vehicle row is locked first, so
    // two requests for the same vehicle are serialised: without the lock both could
    // pass the overlap check before either had inserted its booking, and the vehicle
    // would end up double-booked.
    try {
      return await this.dataSource.transaction(async (manager) => {
        const vehicle = await manager.findOne(Vehicle, {
          where: { id: vehicle_id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!vehicle) {
          throw new NotFoundException('Vehicle not found');
        }

        if (!vehicle.available) {
          throw new BadRequestException('Vehicle is not available for booking');
        }

        const conflict = await manager
          .createQueryBuilder(Booking, 'booking')
          .where('booking.vehicle_id = :vehicleId', { vehicleId: vehicle_id })
          .andWhere('booking.status != :cancelled', {
            cancelled: BookingStatus.CANCELLED,
          })
          // Two ranges overlap when each one starts before the other ends. Treating the
          // return day as occupied means a same-day handover counts as a conflict.
          .andWhere(
            'booking.start_date <= :endDate AND booking.end_date >= :startDate',
            {
              startDate,
              endDate,
            },
          )
          .getOne();

        if (conflict) {
          throw new ConflictException(OVERLAP_MESSAGE);
        }

        // The client does not get to name its own price. The total is derived from the
        // vehicle's stored daily rate, so a tampered request cannot rent a car for zero.
        const totalPrice = Number(vehicle.price_per_day) * days;

        const booking = manager.create(Booking, {
          // Typed as Date on the entity, but the driver returns and accepts
          // 'YYYY-MM-DD' strings for `date` columns. A string avoids the driver
          // formatting a Date in the server's local time zone.
          start_date: startDate as unknown as Date,
          end_date: endDate as unknown as Date,
          total_price: totalPrice,
          notes: notes ?? null,
          pickup_location: pickup_location ?? null,
          return_location: return_location ?? null,
          driver_license: driver_license ?? null,
          status: BookingStatus.PENDING,
          payment_status: BookingPaymentStatus.PENDING,
          user_id: userId,
          vehicle_id: vehicle_id,
          created_at: new Date(),
          updated_at: new Date(),
        });

        const saved = await manager.save(Booking, booking);

        // Written inside the same transaction: a booking that rolls back must not
        // leave a notification behind saying it succeeded.
        await this.notificationsService.create(
          {
            userId: userId,
            type: NotificationType.BOOKING_CREATED,
            title: 'Booking requested',
            body: `Your booking for the ${vehicle.make} ${vehicle.model} from ${start_date} to ${end_date} is awaiting confirmation.`,
            referenceId: saved.id,
          },
          manager,
        );

        return manager.findOneOrFail(Booking, {
          where: { id: saved.id },
          relations: ['user', 'vehicle'],
        });
      });
    } catch (error) {
      // The row lock and the check above make this unreachable for two requests
      // through this method. It is the database refusing a write that got past
      // them, and the caller should see the same answer either way.
      if (isOverlapViolation(error)) {
        throw new ConflictException(OVERLAP_MESSAGE);
      }
      throw error;
    }
  }

  async findAll(
    filters: BookingSearchOptions = {},
  ): Promise<{ data: Booking[]; count: number }> {
    const {
      userId,
      vehicleId,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 10,
    } = filters;

    const skip = (page - 1) * limit;
    const query = this.bookingsRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.user', 'user')
      .leftJoinAndSelect('booking.vehicle', 'vehicle')
      .leftJoinAndSelect('vehicle.owner', 'owner');

    const whereConditions: string[] = [];
    const params: Record<string, any> = {};

    if (userId) {
      whereConditions.push('booking.user_id = :userId');
      params.userId = userId;
    }

    if (vehicleId) {
      whereConditions.push('booking.vehicle_id = :vehicleId');
      params.vehicleId = vehicleId;
    }

    if (filters.paymentStatus) {
      whereConditions.push('booking.payment_status = :paymentStatus');
      params.paymentStatus = filters.paymentStatus;
    }

    if (status) {
      whereConditions.push('booking.status = :status');
      params.status = status;
    }

    if (startDate) {
      whereConditions.push('booking.start_date >= :startDate');
      params.startDate = new Date(startDate);
    }

    if (endDate) {
      whereConditions.push('booking.end_date <= :endDate');
      params.endDate = new Date(endDate);
    }

    if (whereConditions.length > 0) {
      query.where(whereConditions.join(' AND '), params);
    }

    const [data, count] = await query
      .orderBy('booking.created_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return { data, count };
  }

  async findOne(id: string): Promise<Booking> {
    const booking = await this.bookingsRepository.findOne({
      where: { id },
      relations: ['user', 'vehicle', 'payments'],
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${id} not found`);
    }

    return booking;
  }

  async update(
    id: string,
    updateBookingDto: UpdateBookingDto,
    userId: string,
    isAdmin = false,
  ): Promise<Booking> {
    const booking = await this.findOne(id);

    // Check if the user is the owner of the booking or an admin
    if (booking.user.id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to update this booking',
      );
    }

    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.COMPLETED
    ) {
      throw new BadRequestException(
        `A ${booking.status} booking can no longer be edited`,
      );
    }

    // Update the booking
    Object.assign(booking, updateBookingDto);
    return this.bookingsRepository.save(booking);
  }

  async cancel(id: string, userId: string, isAdmin = false): Promise<Booking> {
    const booking = await this.findOne(id);

    // Check if the user is the owner of the booking or an admin
    if (booking.user.id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to cancel this booking',
      );
    }

    // Check if the booking can be cancelled
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Booking is already cancelled');
    }

    if (booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed booking');
    }

    // Update the booking status
    booking.status = BookingStatus.CANCELLED;
    return this.bookingsRepository.save(booking);
  }

  async getVehicleBookings(vehicleId: string): Promise<Booking[]> {
    return this.bookingsRepository.find({
      where: { vehicle: { id: vehicleId } },
      relations: ['user'],
      order: { start_date: 'ASC' },
    });
  }

  /**
   * The date ranges a vehicle is already booked for, and nothing else.
   *
   * Any signed-in user may ask this (the booking form needs it to grey out taken
   * days), so it must not carry the booker's identity, licence, notes or price.
   * Cancelled bookings free the vehicle, so they are not occupied time.
   */
  async getVehicleBookedRanges(
    vehicleId: string,
  ): Promise<{ start_date: Date; end_date: Date }[]> {
    const bookings = await this.bookingsRepository.find({
      where: {
        vehicle: { id: vehicleId },
        status: Not(BookingStatus.CANCELLED),
      },
      select: { id: true, start_date: true, end_date: true },
      order: { start_date: 'ASC' },
    });
    return bookings.map(({ start_date, end_date }) => ({
      start_date,
      end_date,
    }));
  }

  async getUserBookings(userId: string): Promise<Booking[]> {
    return this.bookingsRepository.find({
      where: { user: { id: userId } },
      relations: ['vehicle'],
      order: { start_date: 'DESC' },
    });
  }

  async updateStatus(
    id: string,
    status: BookingStatus,
    userId: string,
    isAdmin = false,
  ): Promise<Booking> {
    const booking = await this.findOne(id);

    // Only admin or the vehicle owner can update the status
    if (booking.vehicle.owner_id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to update the status of this booking',
      );
    }

    // Validate status transition
    if (
      (booking.status === BookingStatus.CANCELLED ||
        booking.status === BookingStatus.COMPLETED) &&
      status !== booking.status
    ) {
      throw new BadRequestException(
        `Cannot change status from ${booking.status} to ${status}`,
      );
    }

    booking.status = status;
    return this.bookingsRepository.save(booking);
  }
}
