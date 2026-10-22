import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { CreateRecommendationDto } from './dto/create-recommendation.dto.js';
import { RecommendationsService } from './recommendations.service.js';
import { GiftMessageService, GiftMessageDto } from './gift-message.service.js';

/**
 * Provides the recommendation endpoint used by kiosk, web, and mobile clients.
 *
 * Base route:
 * /user/recommendations
 *
 * @author Malak
 */
@ApiTags('User Recommendations')
@Controller('user/recommendations')
export class RecommendationsController {
  constructor(private readonly service: RecommendationsService, private readonly giftMessages: GiftMessageService) {}

  @OptionalAuth()
  @RateLimit(10, 60_000)
  @Post('gift-message')
  giftMessage(@Body() dto: GiftMessageDto) {
    return this.giftMessages.generate(dto);
  }

  /**
   * Generates and stores the best perfume recommendations for the supplied recipient preferences.
   *
   * POST /user/recommendations
   */
  @OptionalAuth()
  @RateLimit(20, 60_000)
  @Post()
  create(@Req() req: any, @Body() dto: CreateRecommendationDto) {
    return this.service.create(req.user?.id ?? null, dto);
  }
}
