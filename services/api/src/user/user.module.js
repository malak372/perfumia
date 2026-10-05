var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module, } from '@nestjs/common';
import { ContactModule } from './contact/contact.module.js';
import { PushDevicesModule } from './devices/push-devices.module.js';
import { GuestAccessModule } from './guest/guest-access.module.js';
import { InventoryReservationModule } from './inventory/inventory-reservation.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PerfumesModule } from './perfumes/perfumes.module.js';
import { PersonalizationModule } from './personalization/personalization.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { RecommendationsModule } from './recommendations/recommendations.module.js';
import { SupportModule } from './support/support.module.js';
let UserModule = class UserModule {
};
UserModule = __decorate([
    Module({
        imports: [
            GuestAccessModule,
            InventoryReservationModule,
            ProfileModule,
            PushDevicesModule,
            PerfumesModule,
            RecommendationsModule,
            PersonalizationModule,
            OrdersModule,
            PaymentsModule,
            InvoicesModule,
            NotificationsModule,
            SupportModule,
            ContactModule,
        ],
    })
], UserModule);
export { UserModule };
//# sourceMappingURL=user.module.js.map