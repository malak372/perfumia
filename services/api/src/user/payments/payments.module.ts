import {
  Module,
} from '@nestjs/common';

import { InvoicesModule } from '../invoices/invoices.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

/**
 * Registers payment processing and payment history services.
 *
 * @author Malak
 */
@Module({
  imports: [
    InvoicesModule,
    NotificationsModule,
  ],
  controllers: [
    PaymentsController,
  ],
  providers: [
    PaymentsService,
  ],
  exports: [
    PaymentsService,
  ],
})
export class PaymentsModule {}
