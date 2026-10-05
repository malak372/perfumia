import {
  Global,
  Module,
} from '@nestjs/common';

import { RealtimeGateway } from './realtime.gateway.js';

/**
 * Registers and exports the realtime gateway used by application services.
 *
 * @author Malak
 */
@Global()
@Module({
  providers: [
    RealtimeGateway,
  ],

  exports: [
    RealtimeGateway,
  ],
})
export class RealtimeModule {}