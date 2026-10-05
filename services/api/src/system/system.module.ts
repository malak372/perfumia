import {
  Module,
} from '@nestjs/common';

import { HardwareModule } from './hardware/hardware.module.js';

/**
 * Groups system-facing backend modules that are not intended for end-user clients.
 *
 * @author Malak
 */
@Module({
  imports: [
    HardwareModule,
  ],
})
export class SystemModule {}
