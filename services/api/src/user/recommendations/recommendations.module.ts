import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module.js';
import { AiRecommendationService } from './ai-recommendation.service.js';
import { RecommendationsController } from './recommendations.controller.js';
import { RecommendationsService } from './recommendations.service.js';

/**
 * Registers AI-assisted perfume recommendation services.
 *
 * @author Malak
 */
@Module({
  imports: [StorageModule],
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    AiRecommendationService,
  ],
  exports: [AiRecommendationService],
})
export class RecommendationsModule {}
