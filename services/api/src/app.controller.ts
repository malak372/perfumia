import {
  Controller,
  Get,
} from '@nestjs/common';

import { Public } from './common/decorators/public.decorator.js';

/**
 * Provides application-level endpoints used to verify that the PERFUMIA API is running correctly.
 *
 * @author All Team
 */
@Controller('health')
export class AppController {
  /**
   * Returns a lightweight health response confirming that the API is available.
   *
   * GET /health
   */
  @Public()
  @Get()
  health() {
    return {
      success: true,
      service: 'PERFUMIA API',
      status: 'ok',
    };
  }
}