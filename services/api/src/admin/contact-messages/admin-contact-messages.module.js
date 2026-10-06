var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { AdminContactMessagesController, } from './admin-contact-messages.controller.js';
import { AdminContactMessagesService, } from './admin-contact-messages.service.js';
let AdminContactMessagesModule = class AdminContactMessagesModule {
};
AdminContactMessagesModule = __decorate([
    Module({
        controllers: [
            AdminContactMessagesController,
        ],
        providers: [
            AdminContactMessagesService,
        ],
        exports: [
            AdminContactMessagesService,
        ],
    })
], AdminContactMessagesModule);
export { AdminContactMessagesModule };
//# sourceMappingURL=admin-contact-messages.module.js.map