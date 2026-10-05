import {
  Global,
  Module,
} from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module.js';
import { InventoryReservationService } from './inventory-reservation.service.js';

/**
 * Registers the shared inventory reservation service used by order and hardware workflows.
 *
 * @author Malak
 */
@Global()
@Module({
  imports: [
    NotificationsModule,
  ],
  providers: [
    InventoryReservationService,
  ],
  exports: [
    InventoryReservationService,
  ],
})
export class InventoryReservationModule {}
