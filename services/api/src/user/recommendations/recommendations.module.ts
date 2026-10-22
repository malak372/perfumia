import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module.js';
import { PersonalizationModule } from '../personalization/personalization.module.js';
import { AiRecommendationService } from './ai-recommendation.service.js';
import { RecommendationsController } from './recommendations.controller.js';
import { RecommendationsService } from './recommendations.service.js';
import { GiftMessageService } from './gift-message.service.js';

/**
 * Registers AI-assisted perfume recommendation services.
 *
 * @author Malak
 */
@Module({
  imports: [StorageModule, PersonalizationModule],
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    GiftMessageService,
    AiRecommendationService,
  ],
  exports: [AiRecommendationService],
})
export class RecommendationsModule {}
