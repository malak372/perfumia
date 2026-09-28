import {
  Module,
} from '@nestjs/common';

import {
  FirebasePushService,
} from './firebase-push.service.js';

/**
 * Provides Firebase Cloud Messaging delivery for PERFUMIA notifications.
 *
 * @author Malak
 */
@Module({
  providers: [
    FirebasePushService,
  ],
  exports: [
    FirebasePushService,
  ],
})
export class FirebasePushModule {}
