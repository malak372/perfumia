var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { GuestAccessModule } from '../guest/guest-access.module.js';
import { PersonalizationController } from './personalization.controller.js';
import { PersonalizationService } from './personalization.service.js';
let PersonalizationModule = class PersonalizationModule {
};
PersonalizationModule = __decorate([
    Module({
        imports: [
            GuestAccessModule,
        ],
        controllers: [
            PersonalizationController,
        ],
        providers: [
            PersonalizationService,
        ],
        exports: [
            PersonalizationService,
        ],
    })
], PersonalizationModule);
export { PersonalizationModule };
//# sourceMappingURL=personalization.module.js.map