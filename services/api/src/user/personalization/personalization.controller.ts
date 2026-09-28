import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';
import {
  ApiTags,
} from '@nestjs/swagger';

import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { PersonalizationService } from './personalization.service.js';

/**
 * Provides the public gift page resolved from a secure QR token.
 *
 * Base route:
 * /gift
 *
 * @author Malak
 */
@ApiTags('Gift Personalization')
@Controller()
export class PersonalizationController {
  constructor(
    private readonly service: PersonalizationService,
  ) {}

  /**
   * Returns the public personalized gift content resolved from a secure QR token.
   *
   * GET /gift/:token
   */
  @Public()
  @RateLimit(120, 60_000)
  @Get('gift/:token')
  getGift(
    @Param('token')
    token: string,
  ) {
    return this.service.getPublicGift(
      token,
    );
  }
}
