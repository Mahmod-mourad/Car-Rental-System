import { PartialType, PickType } from '@nestjs/swagger';
import { CreateBookingDto } from './create-booking.dto';

/**
 * Only the descriptive fields can be edited after a booking exists.
 *
 * The vehicle and the dates are deliberately absent. The price is fixed when the
 * booking is created from the vehicle's daily rate and the number of days, so
 * letting a client change either afterwards would change what the booking costs
 * without re-pricing it or re-checking availability. To change them, cancel the
 * booking and make a new one. The global ValidationPipe rejects the fields below
 * if they are sent (forbidNonWhitelisted).
 */
export class UpdateBookingDto extends PartialType(
  PickType(CreateBookingDto, [
    'notes',
    'pickup_location',
    'return_location',
    'driver_license',
  ] as const),
) {}
