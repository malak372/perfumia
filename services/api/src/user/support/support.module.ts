import {
  Module,
} from '@nestjs/common';

import { SupportController } from './support.controller.js';
import { SupportService } from './support.service.js';

/**
 * Registers support-ticket controllers and services.
 *
 * @author Malak
 */
@Module({
  controllers: [
    SupportController,
  ],
  providers: [
    SupportService,
  ],
  exports: [
    SupportService,
  ],
})
export class SupportModule {}
