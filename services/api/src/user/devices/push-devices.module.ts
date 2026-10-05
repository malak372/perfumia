import {
  Module,
} from '@nestjs/common';

import {
  FirebasePushModule,
} from '../../firebase/firebase-push.module.js';

import {
  PushDevicesController,
} from './push-devices.controller.js';

import {
  PushDevicesService,
} from './push-devices.service.js';

/**
 * Registers user-facing Firebase push-device management endpoints.
 *
 * @author Malak
 */
@Module({
  imports: [
    FirebasePushModule,
  ],
  controllers: [
    PushDevicesController,
  ],
  providers: [
    PushDevicesService,
  ],
})
export class PushDevicesModule {}
