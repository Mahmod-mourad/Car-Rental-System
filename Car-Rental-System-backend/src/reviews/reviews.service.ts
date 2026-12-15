import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Review } from '../database/entities/review.entity';
import { Booking, BookingStatus } from '../database/entities/booking.entity';
import { User } from '../database/entities/user.entity';
import { Vehicle } from '../database/entities/vehicle.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewDto } from './dto/review-response.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private reviewsRepository: Repository<Review>,
    @InjectRepository(Booking)
    private bookingsRepository: Repository<Booking>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Vehicle)
    private vehiclesRepository: Repository<Vehicle>,
  ) {}

  /**
   * Public display name: first name and last initial ("Nour H."). The review list
   * is readable without signing in, so it must never fall back to the email
   * address, which is what this used to do when a user had no profile.
   */
  private displayName(review: Review): string {
    const first = review.user?.profile?.first_name?.trim();
    const last = review.user?.profile?.last_name?.trim();
    if (!first) {
      return 'Customer';
    }
    return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
  }

  private mapToDto(review: Review): ReviewDto {
    const userName = this.displayName(review);

    const vehicleName = review.vehicle
      ? `${review.vehicle.make || ''} ${review.vehicle.model || ''}`.trim()
      : 'Unknown Vehicle';

    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      response: review.response,
      created_at: review.created_at,
      updated_at: review.updated_at,
      user_id: review.user_id,
      user_name: userName,
      vehicle_id: review.vehicle_id,
      vehicle_name: vehicleName,
      booking_id: review.booking_id,
    };
  }

  async create(
    createReviewDto: CreateReviewDto,
    userId: string,
  ): Promise<ReviewDto> {
    // Check if the booking exists and is completed
    const booking = await this.bookingsRepository.findOne({
      where: { id: createReviewDto.booking_id },
      relations: ['user', 'vehicle'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Check if the booking belongs to the user
    if (booking.user.id !== userId) {
      throw new ForbiddenException('You can only review your own bookings');
    }

    // Check if the booking is completed
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('You can only review completed bookings');
    }

    // Check if a review already exists for this booking
    const existingReview = await this.reviewsRepository.findOne({
      where: { booking_id: createReviewDto.booking_id },
    });

    if (existingReview) {
      throw new BadRequestException('You have already reviewed this booking');
    }

    // Create the review
    const review = this.reviewsRepository.create({
      rating: createReviewDto.rating,
      comment: createReviewDto.comment,
      user: { id: userId },
      vehicle: { id: booking.vehicle.id },
      booking: { id: booking.id },
      created_at: new Date(),
    });

    let savedReview: Review;
    try {
      savedReview = await this.reviewsRepository.save(review);
    } catch (error) {
      // reviews.booking_id is UNIQUE. Two simultaneous requests can both pass the
      // lookup above; the constraint decides, and the loser gets the same answer.
      if (
        error instanceof QueryFailedError &&
        ((error as { code?: string }).code ?? '') === '23505'
      ) {
        throw new BadRequestException('You have already reviewed this booking');
      }
      throw error;
    }

    // Update vehicle's average rating and review count
    await this.updateVehicleRating(booking.vehicle.id);

    // Re-read so the response carries the reviewer's public name and the vehicle.
    return this.findOne(savedReview.id);
  }

  async findAll(vehicleId?: string): Promise<ReviewDto[]> {
    const query = this.reviewsRepository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.user', 'user')
      .leftJoinAndSelect('user.profile', 'profile')
      .leftJoinAndSelect('review.vehicle', 'vehicle')
      .orderBy('review.created_at', 'DESC')
      .take(100);

    if (vehicleId) {
      query.andWhere('review.vehicle_id = :vehicleId', { vehicleId });
    }

    const reviews = await query.getMany();
    return reviews.map((review) => this.mapToDto(review));
  }

  async findOne(id: string): Promise<ReviewDto> {
    const review = await this.reviewsRepository.findOne({
      where: { id },
      relations: ['user', 'user.profile', 'vehicle'],
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    return this.mapToDto(review);
  }

  async update(
    id: string,
    updateReviewDto: UpdateReviewDto,
    userId: string,
  ): Promise<ReviewDto> {
    const review = await this.reviewsRepository.findOne({
      where: { id },
      relations: ['user', 'user.profile', 'vehicle'],
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    // Only the author edits a review. An admin moderates by deleting, never by
    // rewriting what a customer said.
    if (review.user_id !== userId) {
      throw new ForbiddenException(
        'You are not authorized to update this review',
      );
    }

    // Only allow updating rating and comment
    if (updateReviewDto.rating !== undefined) {
      review.rating = updateReviewDto.rating;
    }

    if (updateReviewDto.comment !== undefined) {
      review.comment = updateReviewDto.comment;
    }

    review.updated_at = new Date();
    const updatedReview = await this.reviewsRepository.save(review);

    // Update vehicle's average rating if rating was changed
    if (updateReviewDto.rating !== undefined) {
      await this.updateVehicleRating(review.vehicle_id);
    }

    return this.mapToDto(updatedReview);
  }

  async remove(id: string, userId: string, isAdmin = false): Promise<void> {
    const review = await this.reviewsRepository.findOne({
      where: { id },
      relations: ['vehicle'],
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    // Check if the user is the owner of the review or an admin
    if (review.user_id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to delete this review',
      );
    }

    const vehicleId = review.vehicle_id;
    await this.reviewsRepository.remove(review);

    // Update vehicle's average rating and review count
    await this.updateVehicleRating(vehicleId);
  }

  async addResponse(
    reviewId: string,
    response: { comment: string },
    userId: string,
    isAdmin = false,
  ): Promise<ReviewDto> {
    const review = await this.reviewsRepository.findOne({
      where: { id: reviewId },
      relations: ['vehicle', 'user', 'user.profile'],
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${reviewId} not found`);
    }

    // The vehicle's owner replies; an admin may too.
    if (review.vehicle.owner_id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'Only the vehicle owner can respond to reviews',
      );
    }

    // Add or update the response
    review.response = {
      comment: response.comment,
      responded_at: new Date(),
    };

    const updatedReview = await this.reviewsRepository.save(review);
    return this.mapToDto(updatedReview);
  }

  private async updateVehicleRating(vehicleId: string): Promise<void> {
    // Calculate new average rating and review count
    const result = await this.reviewsRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'average')
      .addSelect('COUNT(review.id)', 'count')
      .where('review.vehicle_id = :vehicleId', { vehicleId })
      .getRawOne<{ average: string | null; count: string }>();

    // Update the vehicle
    await this.vehiclesRepository.update(vehicleId, {
      average_rating: parseFloat(result?.average ?? '0') || 0,
      review_count: parseInt(result?.count ?? '0', 10) || 0,
    });
  }
}
