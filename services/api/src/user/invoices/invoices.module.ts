import {
  Module,
} from '@nestjs/common';

import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

/**
 * Registers invoice retrieval and generation services.
 *
 * @author Malak
 */
@Module({
  controllers: [
    InvoicesController,
  ],
  providers: [
    InvoicesService,
  ],
  exports: [
    InvoicesService,
  ],
})
export class InvoicesModule {}
