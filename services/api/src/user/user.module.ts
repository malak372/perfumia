import {
  Module,
} from '@nestjs/common';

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

/**
 * Aggregates all end-user PERFUMIA backend features, including profile, push devices, catalog, recommendations, orders, payments, personalization, notifications, support, invoices, contact, guest access, and inventory reservation.
 *
 * @author Malak
 */
@Module({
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
export class UserModule {}
