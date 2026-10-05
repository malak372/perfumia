var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { NotificationsModule } from '../../user/notifications/notifications.module.js';
import { PersonalizationModule } from '../../user/personalization/personalization.module.js';
import { HardwareController } from './hardware.controller.js';
import { HardwareKeyGuard } from './hardware-key.guard.js';
import { HardwareService } from './hardware.service.js';
let HardwareModule = class HardwareModule {
};
HardwareModule = __decorate([
    Module({
        imports: [
            NotificationsModule,
            PersonalizationModule,
        ],
        controllers: [
            HardwareController,
        ],
        providers: [
            HardwareKeyGuard,
            HardwareService,
        ],
        exports: [
            HardwareService,
        ],
    })
], HardwareModule);
export { HardwareModule };
//# sourceMappingURL=hardware.module.js.map