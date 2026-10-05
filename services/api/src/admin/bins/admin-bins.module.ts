/**
 * @file admin-bins.module.ts
 * @description
 * Registers the administrative storage-bin management feature.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminBinsController,
} from './admin-bins.controller.js';

import {
    AdminBinsService,
} from './admin-bins.service.js';

@Module({
    controllers: [
        AdminBinsController,
    ],

    providers: [
        AdminBinsService,
    ],

    exports: [
        AdminBinsService,
    ],
})
export class AdminBinsModule { }