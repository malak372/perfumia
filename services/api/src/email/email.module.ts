import {
  Module,
} from '@nestjs/common';

import { EmailService } from './email.service.js';

/**
 * Provides transactional email delivery for PERFUMIA business events.
 *
 * Responsibilities:
 * - Configure the SMTP mail transport.
 * - Deliver transactional order, payment, invoice, and support emails.
 * - Respect user email notification preferences.
 * - Keep SMTP failures isolated from core business operations.
 *
 * @author Malak
 */
@Module({
  providers: [
    EmailService,
  ],
  exports: [
    EmailService,
  ],
})
export class EmailModule {}
