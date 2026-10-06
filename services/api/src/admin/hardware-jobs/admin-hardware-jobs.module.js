var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { AdminHardwareJobsController, } from './admin-hardware-jobs.controller.js';
import { AdminHardwareJobsService, } from './admin-hardware-jobs.service.js';
let AdminHardwareJobsModule = class AdminHardwareJobsModule {
};
AdminHardwareJobsModule = __decorate([
    Module({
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
], AdminHardwareJobsModule);
export { AdminHardwareJobsModule };
//# sourceMappingURL=admin-hardware-jobs.module.js.map