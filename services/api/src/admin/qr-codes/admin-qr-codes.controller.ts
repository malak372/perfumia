import type {
  Response,
} from 'express';

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';

import {
  Roles,
} from '../../common/decorators/roles.decorator.js';

import {
  Role,
} from '../../common/enums/role.enum.js';

import {
  AdminQrCodesService,
} from './admin-qr-codes.service.js';

import {
  AdminQrCodesQueryDto,
} from './dto/admin-qr-codes-query.dto.js';

import {
  AssignQrCodeDto,
} from './dto/assign-qr-code.dto.js';

import {
  GenerateQrBatchDto,
} from './dto/generate-qr-batch.dto.js';

/**
 * Admin endpoints for pre-generating physical PERFUMIA box QR codes.
 *
 * Production flow:
 * 1. Admin generates and prints a QR batch.
 * 2. Each QrCode remains unassigned in the database.
 * 3. During preparation, the webcam reports the printed QR through the
 *    system hardware endpoint.
 * 4. The backend associates that QrCode with the current GiftMessage.
 */
@ApiTags('Admin - QR Codes')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/qr-codes')
export class AdminQrCodesController {
  constructor(
    private readonly service: AdminQrCodesService,
  ) {}

  @Get()
  findAll(
    @Query()
    query: AdminQrCodesQueryDto,
  ) {
    return this.service.findAll(
      query,
    );
  }

  /** Delete selected unused QR codes through a single API request. */
  @Post('batch/delete')
  async removeBatch(@Body() body: { tokens?: unknown }) {
    if (
      !body ||
      !Array.isArray(body.tokens) ||
      body.tokens.length < 1 ||
      body.tokens.length > 100 ||
      body.tokens.some((token) => typeof token !== 'string')
    ) {
      throw new BadRequestException('Provide between 1 and 100 QR tokens');
    }
    return this.service.removeBatch(body.tokens as string[]);
  }

  @Get(':token')
  findOne(
    @Param('token')
    token: string,
  ) {
    return this.service.findOne(
      token,
    );
  }

  /**
   * Generates real database-backed QRs and returns one printable PDF page
   * per physical box. widthCm/heightCm can be 15x15, 20x20, or custom.
   */
  @Post('batch/pdf')
  async generateBatchPdf(
    @Body()
    dto: GenerateQrBatchDto,
    @Res()
    response: Response,
  ) {
    const result =
      await this.service.generateBatchPdf(
        dto,
      );

    response.setHeader(
      'Content-Type',
      'application/pdf',
    );

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.fileName}"`,
    );

    response.setHeader(
      'Content-Length',
      String(
        result.pdf.byteLength,
      ),
    );

    response.setHeader(
      'X-PERFUMIA-QR-Count',
      String(
        result.tokens.length,
      ),
    );

    response.end(
      result.pdf,
    );
  }

  /**
   * Manual/recovery association endpoint.
   * Normal production association is performed by the webcam/hardware route.
   */
  @Patch(':token/assign')
  assign(
    @Param('token')
    token: string,
    @Body()
    dto: AssignQrCodeDto,
  ) {
    return this.service.assign(
      token,
      dto.orderId,
    );
  }

  /** Permanently deletes only unused, unlinked QR tokens. */
  @Delete(':token')
  remove(@Param('token') token: string) {
    return this.service.remove(token);
  }

  /**
   * Removes an association before the gift has been completed.
   */
  @Patch(':token/unassign')
  unassign(
    @Param('token')
    token: string,
  ) {
    return this.service.unassign(
      token,
    );
  }
}
