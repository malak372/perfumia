/**
 * @file admin-ai-models.controller.ts
 * @description
 * Handles administrative AI model configuration requests
 * in the PERFUMIA system.
 *
 * Provides protected endpoints for creating, retrieving,
 * updating, enabling, and disabling AI model configurations.
 *
 * @author Eman
 */

import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiTags,
} from '@nestjs/swagger';

import {
    Roles,
} from '../../common/decorators/roles.decorator.js';

import {
    Role,
} from '../../common/enums/role.enum.js';

import {
    AdminAiModelsService,
} from './admin-ai-models.service.js';

import {
    AdminAiModelsQueryDto,
} from './dto/admin-ai-models-query.dto.js';

import {
    CreateAdminAiModelDto,
} from './dto/create-admin-ai-model.dto.js';

import {
    UpdateAdminAiModelDto,
} from './dto/update-admin-ai-model.dto.js';

@ApiTags(
    'Admin - AI Models',
)
@ApiBearerAuth(
    'access-token',
)
@Roles(
    Role.ADMIN,
)
@Controller(
    'admin/ai-models',
)
export class AdminAiModelsController {
    constructor(
        private readonly service:
            AdminAiModelsService,
    ) { }

    /**
     * Creates a new AI model configuration.
     */
    @Post()
    create(
        @Body()
        dto: CreateAdminAiModelDto,
    ) {
        return this.service.create(
            dto,
        );
    }

    /**
     * Retrieves AI model configurations.
     */
    @Get()
    findAll(
        @Query()
        query: AdminAiModelsQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves a specific AI model configuration.
     */
    @Get(':id')
    findOne(
        @Param('id')
        id: string,
    ) {
        return this.service.findOne(
            id,
        );
    }

    /**
     * Updates an AI model configuration.
     */
    @Patch(':id')
    update(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateAdminAiModelDto,
    ) {
        return this.service.update(
            id,
            dto,
        );
    }

    /**
     * Enables an AI model.
     */
    @Patch(':id/enable')
    enable(
        @Param('id')
        id: string,
    ) {
        return this.service.enable(
            id,
        );
    }

    /**
     * Disables an AI model.
     */
    @Patch(':id/disable')
    disable(
        @Param('id')
        id: string,
    ) {
        return this.service.disable(
            id,
        );
    }
}