import {
  Module,
} from '@nestjs/common';

import { InventoryReservationModule } from '../inventory/inventory-reservation.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PersonalizationModule } from '../personalization/personalization.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

/**
 * Registers the order controller and order business service.
 *
 * @author Malak
 */
@Module({
  imports: [
    InventoryReservationModule,
    NotificationsModule,
    PersonalizationModule,
  ],
  controllers: [
    OrdersController,
  ],
  providers: [
    OrdersService,
  ],
  exports: [
    OrdersService,
  ],
})
export class OrdersModule {}
