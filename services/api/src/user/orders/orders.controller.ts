import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';

/**
 * Provides user and guest order endpoints.
 *
 * Responsibilities:
 * - Create an order from a validated recommendation.
 * - List and retrieve authenticated user orders.
 * - Cancel eligible orders.
 * - Track an order using its public tracking token.
 *
 * @author Malak
 */
@ApiTags('User Orders')
@Controller()
export class OrdersController {
  constructor(
    private readonly service: OrdersService,
  ) {}

  /**
   * Creates a new order from a valid recommendation for either an authenticated user or guest session.
   *
   * POST /user/orders
   */
  @OptionalAuth()
  @RateLimit(20, 60_000)
  @Post('user/orders')
  create(
    @Req() req: any,
    @Headers('x-guest-token')
    guestToken: string | undefined,
    @Body()
    dto: CreateOrderDto,
  ) {
    return this.service.create(
      req.user ?? null,
      dto,
      guestToken,
    );
  }

  /**
   * Returns the authenticated user order history.
   *
   * GET /user/orders
   */
  @ApiBearerAuth('access-token')
  @Roles(Role.USER)
  @Get('user/orders')
  list(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.list(userId);
  }

  /**
   * Returns details for one order owned by the authenticated user.
   *
   * GET /user/orders/:id
   */
  @ApiBearerAuth('access-token')
  @Roles(Role.USER)
  @Get('user/orders/:id')
  get(
    @CurrentUser('id')
    userId: string,
    @Param('id')
    id: string,
  ) {
    return this.service.get(userId, id);
  }

  /**
   * Cancels an eligible order and releases any remaining inventory reservation.
   *
   * PATCH /user/orders/:id/cancel
   */
  @ApiBearerAuth('access-token')
  @Roles(Role.USER)
  @Patch('user/orders/:id/cancel')
  cancel(
    @CurrentUser('id')
    userId: string,
    @Param('id')
    id: string,
  ) {
    return this.service.cancel(userId, id);
  }

  /**
   * Returns public order-tracking information using the secure tracking token.
   *
   * GET /track/:token
   */
  @Public()
  @RateLimit(60, 60_000)
  @Get('track/:token')
  track(
    @Param('token')
    token: string,
  ) {
    return this.service.track(token);
  }
}
