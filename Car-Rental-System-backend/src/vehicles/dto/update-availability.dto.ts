import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateAvailabilityDto {
  @ApiProperty({ description: 'Whether the vehicle can currently be booked' })
  @IsBoolean()
  available: boolean;
}
