/**
 * @file admin-hardware-jobs.module.ts
 * @description
 * Registers administrative hardware job
 * monitoring and recovery functionality.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminHardwareJobsController,
} from './admin-hardware-jobs.controller.js';

import {
    AdminHardwareJobsService,
} from './admin-hardware-jobs.service.js';

@Module({
    controllers: [
        AdminHardwareJobsController,
    ],

    providers: [
        AdminHardwareJobsService,
    ],

    exports: [
        AdminHardwareJobsService,
    ],
})
export class AdminHardwareJobsModule { }