import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiTags,
} from '@nestjs/swagger';

import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { ReportHardwareErrorDto } from './dto/report-hardware-error.dto.js';
import { ScanBoxQrDto } from './dto/scan-box-qr.dto.js';
import { UpdateHardwareStatusDto } from './dto/update-hardware-status.dto.js';
import { HardwareKeyGuard } from './hardware-key.guard.js';
import { HardwareService } from './hardware.service.js';

/**
 * Provides system-only endpoints consumed by the Raspberry Pi or hardware controller.
 *
 * Responsibilities:
 * - Claim the next queued hardware job.
 * - Return the predefined rack location for perfume retrieval.
 * - Report hardware state transitions.
 * - Associate the pre-printed box QR after camera scanning.
 * - Record hardware errors and retries.
 *
 * Base route:
 * /system/hardware
 *
 * @author Malak
 */
@ApiTags('System Hardware')
@ApiHeader({
  name:
    'X-Hardware-Key',
  required:
    true,
})
@Public()
@UseGuards(
  HardwareKeyGuard,
)
@RateLimit(240, 60_000)
@Controller('system/hardware')
export class HardwareController {
  constructor(
    private readonly service: HardwareService,
  ) {}

  /**
   * Claims and returns the next queued hardware job for execution.
   *
   * POST /system/hardware/jobs/next
   */
  @Post('jobs/next')
  next() {
    return this.service.claimNextJob();
  }

  /** Read-only recovery endpoint for an in-progress Mega job. */
  @Get('jobs/active')
  async active() {
    return { job: await this.service.getActiveJob() };
  }

  /**
   * Returns the execution payload for a specific hardware job.
   *
   * GET /system/hardware/jobs/:id
   */
  @Get('jobs/:id')
  async get(
    @Param('id')
    id: string,
  ) {
    // Defensive fallback: some deployed route configurations can resolve
    // /jobs/active through /jobs/:id. Never send "active" to a UUID column.
    if (id === 'active') {
      return { job: await this.service.getActiveJob() };
    }

    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)) {
      throw new BadRequestException('Hardware job ID must be a valid UUID');
    }

    return this.service.getJobPayload(id);
  }

  /**
   * Applies a validated normal hardware-job state transition.
   *
   * PATCH /system/hardware/jobs/:id/status
   */
  @Patch('jobs/:id/status')
  updateStatus(
    @Param('id')
    id: string,
    @Body()
    dto: UpdateHardwareStatusDto,
  ) {
    return this.service.updateStatus(
      id,
      dto,
    );
  }

  /**
   * Associates the QR code already printed on the current gift box with the
   * order's digital text/voice message. A successful association moves the
   * hardware job from QR_SCANNING to WAXING.
   *
   * POST /system/hardware/jobs/:id/box-qr
   */
  @Post('jobs/:id/box-qr')
  associateBoxQr(
    @Param('id')
    id: string,
    @Body()
    dto: ScanBoxQrDto,
  ) {
    return this.service.associateBoxQr(
      id,
      dto,
    );
  }

  /**
   * Records a hardware execution error and updates the affected job.
   *
   * POST /system/hardware/jobs/:id/error
   */
  @Post('jobs/:id/error')
  reportError(
    @Param('id')
    id: string,
    @Body()
    dto: ReportHardwareErrorDto,
  ) {
    return this.service.reportError(
      id,
      dto,
    );
  }

  /**
   * Retries an eligible failed hardware job within the configured retry limit.
   *
   * POST /system/hardware/jobs/:id/retry
   */
  @Post('jobs/:id/retry')
  retry(
    @Param('id')
    id: string,
  ) {
    return this.service.retry(
      id,
    );
  }
}
