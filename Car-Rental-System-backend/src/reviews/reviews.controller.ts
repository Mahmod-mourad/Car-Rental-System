import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../database/entities/user.entity';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';
import { ReviewDto } from './dto/review-response.dto';

/**
 * Authentication and roles come from the global guards. Reading is public;
 * everything that writes needs a token and a role, and the service then checks
 * ownership.
 */
@ApiTags('Reviews')
@Controller('reviews')
@ApiBearerAuth('JWT-auth')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({
    summary:
      'Review a vehicle you rented. Needs one of your own completed bookings; one review per booking.',
  })
  @ApiResponse({ status: 201, type: ReviewDto })
  @ApiResponse({
    status: 400,
    description: 'Booking not completed, or already reviewed.',
  })
  @ApiResponse({
    status: 403,
    description: 'Not your booking, or not a customer.',
  })
  @ApiResponse({ status: 404, description: 'Booking not found.' })
  create(
    @Body() createReviewDto: CreateReviewDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ReviewDto> {
    return this.reviewsService.create(createReviewDto, req.user.userId);
  }

  @Get()
  @Public()
  @ApiOperation({
    summary: 'List reviews (public), newest first, optionally for one vehicle',
  })
  @ApiQuery({ name: 'vehicleId', required: false })
  @ApiResponse({ status: 200, type: [ReviewDto] })
  findAll(
    @Query('vehicleId', new ParseUUIDPipe({ optional: true }))
    vehicleId?: string,
  ): Promise<ReviewDto[]> {
    return this.reviewsService.findAll(vehicleId);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get one review (public)' })
  @ApiResponse({ status: 200, type: ReviewDto })
  @ApiResponse({ status: 404, description: 'Review not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ReviewDto> {
    return this.reviewsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Edit your own review (rating and comment)' })
  @ApiResponse({ status: 200, type: ReviewDto })
  @ApiResponse({ status: 403, description: 'Not your review.' })
  @ApiResponse({ status: 404, description: 'Review not found.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateReviewDto: UpdateReviewDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ReviewDto> {
    return this.reviewsService.update(id, updateReviewDto, req.user.userId);
  }

  @Delete(':id')
  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete your own review. Admins can delete any (moderation).',
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 403, description: 'Not your review.' })
  @ApiResponse({ status: 404, description: 'Review not found.' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<void> {
    return this.reviewsService.remove(
      id,
      req.user.userId,
      req.user.role === UserRole.ADMIN,
    );
  }

  @Post(':id/response')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.AGENT, UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({
    summary:
      "Reply to a review of your vehicle (the vehicle's owner, or an admin)",
  })
  @ApiResponse({ status: 200, type: ReviewDto })
  @ApiResponse({ status: 403, description: 'Not the vehicle owner.' })
  @ApiResponse({ status: 404, description: 'Review not found.' })
  addResponse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyReviewDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ReviewDto> {
    return this.reviewsService.addResponse(
      id,
      { comment: dto.comment },
      req.user.userId,
      req.user.role === UserRole.ADMIN,
    );
  }
}
