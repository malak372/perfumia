/**
 * @file admin-inventory.module.ts
 * @description
 * Registers the administrative inventory management
 * feature in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminInventoryController,
} from './admin-inventory.controller.js';

import {
    AdminInventoryService,
} from './admin-inventory.service.js';

@Module({
    controllers: [
        AdminInventoryController,
    ],

    providers: [
        AdminInventoryService,
    ],

    exports: [
        AdminInventoryService,
    ],
})
export class AdminInventoryModule { }