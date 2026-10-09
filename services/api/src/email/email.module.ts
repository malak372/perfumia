import {
  Module,
} from '@nestjs/common';

import { EmailService } from './email.service.js';

/**
 * Provides transactional email delivery for PERFUMIA business events.
 *
 * Responsibilities:
 * - Deliver via Gmail API HTTPS + OAuth2 on Railway Hobby or SMTP locally.
 * - Deliver transactional order, payment, invoice, and support emails.
 * - Respect user email notification preferences.
 * - Keep email provider failures isolated from core business operations.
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
