var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { AdminDashboardModule, } from './dashboard/admin-dashboard.module.js';
import { AdminUsersModule, } from './users/admin-users.module.js';
import { AdminPerfumesModule, } from './perfumes/admin-perfumes.module.js';
import { AdminBinsModule, } from './bins/admin-bins.module.js';
import { AdminInventoryModule, } from './inventory/admin-inventory.module.js';
import { AdminAiModelsModule, } from './ai-models/admin-ai-models.module.js';
import { AdminOrdersModule, } from './orders/admin-orders.module.js';
import { AdminPaymentsModule, } from './payments/admin-payments.module.js';
import { AdminHardwareJobsModule, } from './hardware-jobs/admin-hardware-jobs.module.js';
import { AdminContactMessagesModule, } from './contact-messages/admin-contact-messages.module.js';
let AdminModule = class AdminModule {
};
AdminModule = __decorate([
    Module({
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
], AdminModule);
export { AdminModule };
//# sourceMappingURL=admin.module.js.map