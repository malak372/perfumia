/**
 * @file admin-hardware-jobs.controller.ts
 * @description
 * Handles administrative hardware job monitoring
 * and safe recovery operations.
 *
 * @author Eman
 */

import {
    Controller,
    Get,
    Param,
    Patch,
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
    AdminHardwareJobsService,
} from './admin-hardware-jobs.service.js';

import {
    AdminHardwareJobsQueryDto,
} from './dto/admin-hardware-jobs-query.dto.js';

import {
    AdminHardwareJobEventsQueryDto,
} from './dto/admin-hardware-job-events-query.dto.js';

@ApiTags('Admin - Hardware Jobs')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/hardware-jobs')
export class AdminHardwareJobsController {
    constructor(
        private readonly service:
            AdminHardwareJobsService,
    ) { }

    @Get()
    findAll(
        @Query()
        query: AdminHardwareJobsQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    @Get('events')
    findEvents(
        @Query()
        query: AdminHardwareJobEventsQueryDto,
    ) {
        return this.service.findEvents(
            query,
        );
    }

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
     * Safely requeues a failed hardware job.
     */
    @Patch(':id/retry')
    retry(
        @Param('id')
        id: string,
    ) {
        return this.service.retry(
            id,
        );
    }

    /**
     * Cancels a job that has not reached
     * an irreversible physical stage.
     */
    @Patch(':id/cancel')
    cancel(
        @Param('id')
        id: string,
    ) {
        return this.service.cancel(
            id,
        );
    }
}