/**
 * @file admin-ai-models.module.ts
 * @description
 * Registers the administrative AI model management
 * feature in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminAiModelsController,
} from './admin-ai-models.controller.js';

import {
    AdminAiModelsService,
} from './admin-ai-models.service.js';

@Module({
    controllers: [
        AdminAiModelsController,
    ],

    providers: [
        AdminAiModelsService,
    ],

    exports: [
        AdminAiModelsService,
    ],
})
export class AdminAiModelsModule { }