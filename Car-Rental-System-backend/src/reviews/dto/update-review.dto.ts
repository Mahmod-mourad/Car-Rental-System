import { PartialType, PickType } from '@nestjs/swagger';
import { CreateReviewDto } from './create-review.dto';

/**
 * An author can change what they wrote (rating and comment), nothing else.
 * `booking_id` is excluded so a review cannot be re-pointed at another booking.
 */
export class UpdateReviewDto extends PartialType(
  PickType(CreateReviewDto, ['rating', 'comment'] as const),
) {}
