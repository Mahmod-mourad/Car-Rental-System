import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '../../database/entities/user.entity';

/**
 * What an admin may change on a user row. Names, phone and the like live on the
 * profile and are edited through PATCH /auth/profile. This used to extend
 * PartialType(CreateUserDto), which silently accepted a password and several
 * fields the users table does not have.
 */
export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'user@example.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;
}
