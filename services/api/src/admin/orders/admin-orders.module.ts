/**
 * @file admin-orders.module.ts
 * @description
 * Registers the administrative order management
 * feature in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminOrdersController,
} from './admin-orders.controller.js';

import {
    AdminOrdersService,
} from './admin-orders.service.js';

@Module({
    controllers: [
        AdminOrdersController,
    ],

    providers: [
        AdminOrdersService,
    ],

    exports: [
        AdminOrdersService,
    ],
})
export class AdminOrdersModule { }