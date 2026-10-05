/**
 * @file admin-payments.module.ts
 * @description
 * Registers administrative payment monitoring
 * functionality for PERFUMIA.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminPaymentsController,
} from './admin-payments.controller.js';

import {
    AdminPaymentsService,
} from './admin-payments.service.js';

@Module({
    controllers: [
        AdminPaymentsController,
    ],

    providers: [
        AdminPaymentsService,
    ],

    exports: [
        AdminPaymentsService,
    ],
})
export class AdminPaymentsModule { }