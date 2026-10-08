import {
  Module,
} from '@nestjs/common';

import { AuthController } from './auth.controller.js';
import { EmailModule } from '../email/email.module.js';

import { AuthService } from './auth.service.js';
import { AuthLockService } from './auth-lock.service.js';
import { GuestClaimService } from './guest-claim.service.js';

/**
 * Registers NestJS dependencies for the auth feature.
 *
 * @author Malak
 */
@Module({
  imports: [EmailModule],
  controllers: [
    AuthController,
  ],

  providers: [
    AuthService,
    AuthLockService,
    GuestClaimService,
  ],

  exports: [
    AuthService,
    GuestClaimService,
  ],
})
export class AuthModule {}