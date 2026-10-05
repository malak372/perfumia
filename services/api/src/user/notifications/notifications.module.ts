import {
  Module,
} from '@nestjs/common';

import { EmailModule } from '../../email/email.module.js';
import { FirebasePushModule } from '../../firebase/firebase-push.module.js';

import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Registers and exports notification services used across user and system workflows.
 *
 * @author Malak
 */
@Module({
  imports: [
    EmailModule,
    FirebasePushModule,
  ],
  controllers: [
    NotificationsController,
  ],
  providers: [
    NotificationsService,
  ],
  exports: [
    NotificationsService,
  ],
})
export class NotificationsModule {}
