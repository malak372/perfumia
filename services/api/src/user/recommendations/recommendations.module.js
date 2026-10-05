var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module.js';
import { AiRecommendationService } from './ai-recommendation.service.js';
import { RecommendationsController } from './recommendations.controller.js';
import { RecommendationsService } from './recommendations.service.js';
let RecommendationsModule = class RecommendationsModule {
};
RecommendationsModule = __decorate([
    Module({
        imports: [StorageModule],
        controllers: [RecommendationsController],
        providers: [
            RecommendationsService,
            AiRecommendationService,
        ],
        exports: [AiRecommendationService],
    })
], RecommendationsModule);
export { RecommendationsModule };
//# sourceMappingURL=recommendations.module.js.map