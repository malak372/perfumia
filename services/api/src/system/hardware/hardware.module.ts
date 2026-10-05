import {
  Module,
} from '@nestjs/common';

import { NotificationsModule } from '../../user/notifications/notifications.module.js';
import { PersonalizationModule } from '../../user/personalization/personalization.module.js';
import { HardwareController } from './hardware.controller.js';
import { HardwareKeyGuard } from './hardware-key.guard.js';
import { HardwareService } from './hardware.service.js';

/**
 * Registers the hardware execution controller, guard, and service.
 *
 * @author Malak
 */
@Module({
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
export class HardwareModule {}
