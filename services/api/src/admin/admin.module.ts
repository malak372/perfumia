/**
 * @file admin.module.ts
 * @description
 * Aggregates all administrative modules used by PERFUMIA.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminDashboardModule,
} from './dashboard/admin-dashboard.module.js';

import {
    AdminUsersModule,
} from './users/admin-users.module.js';

import {
    AdminPerfumesModule,
} from './perfumes/admin-perfumes.module.js';

import {
    AdminBinsModule,
} from './bins/admin-bins.module.js';

import {
    AdminInventoryModule,
} from './inventory/admin-inventory.module.js';

import {
    AdminAiModelsModule,
} from './ai-models/admin-ai-models.module.js';

import {
    AdminOrdersModule,
} from './orders/admin-orders.module.js';

import {
    AdminPaymentsModule,
} from './payments/admin-payments.module.js';

import {
    AdminHardwareJobsModule,
} from './hardware-jobs/admin-hardware-jobs.module.js';

import {
    AdminContactMessagesModule,
} from './contact-messages/admin-contact-messages.module.js';

@Module({
    imports: [
        AdminDashboardModule,
        AdminUsersModule,
        AdminPerfumesModule,
        AdminBinsModule,
        AdminInventoryModule,
        AdminAiModelsModule,
        AdminOrdersModule,
        AdminPaymentsModule,
        AdminHardwareJobsModule,
        AdminContactMessagesModule,
    ],
})
export class AdminModule { }