import {
  Module,
} from '@nestjs/common';

import { GuestAccessModule } from '../guest/guest-access.module.js';
import { PersonalizationController } from './personalization.controller.js';
import { PersonalizationService } from './personalization.service.js';
import { GiftMessageAiService } from './gift-message-ai.service.js';

/**
 * Registers and exports gift personalization services.
 *
 * @author Malak
 */
@Module({
  imports: [
    GuestAccessModule,
  ],
  controllers: [
    PersonalizationController,
  ],
  providers: [
    PersonalizationService,
    GiftMessageAiService,
  ],
  exports: [
    PersonalizationService,
    GiftMessageAiService,
  ],
})
export class PersonalizationModule {}
