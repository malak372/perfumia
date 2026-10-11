import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';
import {
  randomUUID,
} from 'node:crypto';

import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

import {
  PrismaService,
} from '../../prisma/prisma.service.js';
import {
  PersonalizationService,
} from '../../user/personalization/personalization.service.js';

import {
  AdminQrCodesQueryDto,
} from './dto/admin-qr-codes-query.dto.js';
import {
  GenerateQrBatchDto,
} from './dto/generate-qr-batch.dto.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Generates and manages the independent pre-printed QR inventory used on
 * PERFUMIA physical gift boxes.
 *
 * QrCode.giftId intentionally stays NULL at generation/printing time.
 * The hardware webcam later associates the scanned token with GiftMessage.
 */
@Injectable()
export class AdminQrCodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly personalization: PersonalizationService,
  ) {}

  async findAll(
    query: AdminQrCodesQueryDto,
  ) {
    let qrCodes =
      await this.prisma.db.orm.public.QrCode.all();

    if (
      query.status ===
      'assigned'
    ) {
      qrCodes =
        qrCodes.filter(
          (qr) =>
            qr.giftId !== null,
        );
    }

    if (
      query.status ===
      'unassigned'
    ) {
      qrCodes =
        qrCodes.filter(
          (qr) =>
            qr.giftId === null,
        );
    }

    const search =
      query.search
        ?.trim()
        .toLowerCase();

    if (search) {
      qrCodes =
        qrCodes.filter(
          (qr) =>
            qr.token
              .toLowerCase()
              .includes(
                search,
              ) ||
            qr.giftId
              ?.toLowerCase()
              .includes(
                search,
              ) === true,
        );
    }

    qrCodes.sort(
      (a, b) =>
        this.toTimestamp(
          b.createdAt,
        ) -
        this.toTimestamp(
          a.createdAt,
        ),
    );

    const page =
      query.page ?? 1;
    const limit =
      query.limit ?? 20;
    const total =
      qrCodes.length;
    const totalPages =
      Math.max(
        1,
        Math.ceil(
          total / limit,
        ),
      );
    const start =
      (page - 1) * limit;

    return {
      success: true,
      data:
        qrCodes
          .slice(
            start,
            start + limit,
          )
          .map(
            (qr) => ({
              ...qr,
              assigned:
                qr.giftId !== null,
              publicUrl:
                this.buildPublicGiftUrl(
                  qr.token,
                ),
            }),
          ),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      summary: {
        total,
        assigned:
          qrCodes.filter(
            (qr) =>
              qr.giftId !== null,
          ).length,
        unassigned:
          qrCodes.filter(
            (qr) =>
              qr.giftId === null,
          ).length,
      },
    };
  }

  async findOne(
    rawToken: string,
  ) {
    const token =
      this.normalizeToken(
        rawToken,
      );

    const qr =
      await this.prisma.db.orm.public.QrCode.first({
        token,
      });

    if (!qr) {
      throw new NotFoundException(
        'QR code not found',
      );
    }

    let gift: any = null;
    let order: any = null;

    if (qr.giftId) {
      gift =
        await this.prisma.db.orm.public.GiftMessage.first({
          id:
            qr.giftId,
        });

      if (gift) {
        order =
          await this.prisma.db.orm.public.Order.first({
            id:
              gift.orderId,
          });
      }
    }

    return {
      success: true,
      qrCode: {
        ...qr,
        assigned:
          qr.giftId !== null,
        publicUrl:
          this.buildPublicGiftUrl(
            qr.token,
          ),
      },
      giftMessage:
        gift,
      order:
        order
          ? {
              id:
                order.id,
              orderNumber:
                order.orderNumber,
              status:
                order.status,
            }
          : null,
    };
  }

  /**
   * Creates unique UUID tokens, renders the PDF, then persists every token in
   * one transaction. The PDF is returned only if database persistence succeeds.
   */
  async generateBatchPdf(
    dto: GenerateQrBatchDto,
  ) {
    const tokens =
      Array.from(
        {
          length:
            dto.quantity,
        },
        () =>
          randomUUID()
            .toLowerCase(),
      );

    const entries =
      tokens.map(
        (token) => ({
          token,
          url:
            this.buildPublicGiftUrl(
              token,
            ),
        }),
      );

    const pdf =
      await this.buildPdf(
        entries,
        dto.widthCm,
        dto.heightCm,
        dto.backgroundColor ?? '#F3C1C7',
      );

    await this.prisma.db.transaction(async (tx) => {
      for (
        const token
        of tokens
      ) {
        await tx.orm.public.QrCode.create({
          token,
          giftId:
            null,
          assignedAt:
            null,
        });
      }
    });

    const sizeLabel =
      `${this.formatDimension(dto.widthCm)}x${this.formatDimension(dto.heightCm)}`;

    return {
      pdf,
      tokens,
      fileName:
        `PERFUMIA_${sizeLabel}_${dto.quantity}QR.pdf`,
    };
  }

  /**
   * Manual/recovery association. The hardware webcam normally performs the
   * same GiftMessage association through System Hardware.
   */
  async assign(
    rawToken: string,
    orderId: string,
  ) {
    const token =
      this.normalizeToken(
        rawToken,
      );

    const order =
      await this.prisma.db.orm.public.Order.first({
        id:
          orderId,
      });

    if (!order) {
      throw new NotFoundException(
        'Order not found',
      );
    }

    if (
      order.status ===
      'COMPLETED' ||
      order.status ===
      'CANCELLED'
    ) {
      throw new ConflictException(
        `QR association cannot be changed for a ${order.status.toLowerCase()} order`,
      );
    }

    const association =
      await this.prisma.db.transaction(async (tx) =>
        this.personalization.associateScannedQrInTransaction(
          tx,
          {
            orderId,
            qrValue:
              token,
          },
        ),
      );

    return {
      success: true,
      qrToken:
        association.qrToken,
      qrUrl:
        association.qrUrl,
      idempotent:
        association.idempotent,
    };
  }

  async unassign(
    rawToken: string,
  ) {
    const token =
      this.normalizeToken(
        rawToken,
      );

    return this.prisma.db.transaction(async (tx) => {
      const qr =
        await tx.orm.public.QrCode.first({
          token,
        });

      if (!qr) {
        throw new NotFoundException(
          'QR code not found',
        );
      }

      if (!qr.giftId) {
        return {
          success: true,
          qrCode:
            qr,
          idempotent:
            true,
        };
      }

      const gift =
        await tx.orm.public.GiftMessage.first({
          id:
            qr.giftId,
        });

      if (!gift) {
        throw new BadRequestException(
          'QR points to a missing gift message',
        );
      }

      const order =
        await tx.orm.public.Order.first({
          id:
            gift.orderId,
        });

      if (
        order?.status ===
        'COMPLETED'
      ) {
        throw new ConflictException(
          'A QR assigned to a completed order cannot be unassigned',
        );
      }

      const job =
        order
          ? await tx.orm.public.HardwareJob.first({
              orderId:
                order.id,
            })
          : null;

      if (
        job &&
        [
          'WAXING',
          'DONE',
        ].includes(
          job.status,
        )
      ) {
        throw new ConflictException(
          'QR cannot be unassigned after wax sealing has started',
        );
      }

      await tx.orm.public.GiftMessage
        .where({
          id:
            gift.id,
          qrToken:
            token,
        })
        .update({
          qrToken:
            null,
          qrUrl:
            null,
          qrAssociatedAt:
            null,
        });

      const updated =
        await tx.orm.public.QrCode
          .where({
            id:
              qr.id,
            giftId:
              gift.id,
          })
          .update({
            giftId:
              null,
            assignedAt:
              null,
          });

      if (!updated) {
        throw new BadRequestException(
          'QR association changed concurrently',
        );
      }

      return {
        success: true,
        qrCode:
          updated,
        idempotent:
          false,
      };
    });
  }

  /**
   * Safe physical QR removal. Atomic conditional DELETE ensures a token
   * cannot be deleted if the hardware associates it at the same moment.
   * Check both directions of the relation to avoid dangling gift links.
   */
  async remove(rawToken: string) {
    const token = this.normalizeToken(rawToken);
    return this.prisma.db.transaction(async (tx) => {
      const qr = await tx.orm.public.QrCode.first({ token });
      if (!qr) throw new NotFoundException('QR code not found');
      if (qr.giftId || qr.assignedAt) {
        throw new ConflictException('Assigned QR codes cannot be deleted');
      }
      const gift = await tx.orm.public.GiftMessage.first({ qrToken: token });
      if (gift) {
        throw new ConflictException('This QR is linked to a gift message and cannot be deleted');
      }
      const plan = this.prisma.db.raw.sql`
        DELETE FROM "qrCode"
        WHERE "id" = CAST(${qr.id} AS uuid)
          AND "giftId" IS NULL
          AND "assignedAt" IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM "giftMessage"
            WHERE "qrToken" = CAST(${token} AS uuid)
          )
      `.affectedCount().build();
      const { affectedRows } = await tx.execute(plan);
      if (affectedRows !== 1) {
        throw new ConflictException('QR code was linked or changed; deletion cancelled');
      }
      return { success: true, deletedToken: token };
    });
  }

  /** Batch deletion shares the same protection as individual deletion. */
  async removeBatch(rawTokens: string[]) {
    const tokens = [...new Set(rawTokens.map((token) => this.normalizeToken(token)))];
    const deleted: string[] = [];
    const failed: Array<{ token: string; message: string }> = [];

    // Each deletion runs in its own atomic transaction so a protected QR
    // cannot prevent other eligible QR codes from being removed.
    for (const token of tokens) {
      try {
        await this.remove(token);
        deleted.push(token);
      } catch (error) {
        failed.push({
          token,
          message: error instanceof Error ? error.message : 'Could not delete QR code',
        });
      }
    }

    return {
      success: failed.length === 0,
      deletedCount: deleted.length,
      failedCount: failed.length,
      deleted,
      failed,
    };
  }

  /**
   * Builds a print-ready PDF matching the approved PERFUMIA box style:
   * blush background, gold frame/lotus/typography, central black QR, and
   * "SCAN YOUR GIFT". Each QR receives its own exact-size page.
   */
  private async buildPdf(
    entries: Array<{
      token: string;
      url: string;
    }>,
    widthCm: number,
    heightCm: number,
    backgroundColor: string,
  ): Promise<Buffer> {
    const width =
      this.cmToPoints(
        widthCm,
      );
    const height =
      this.cmToPoints(
        heightCm,
      );

    const chunks: Buffer[] = [];

    const document =
      new PDFDocument({
        autoFirstPage:
          false,
        margin:
          0,
        compress:
          true,
        info: {
          Title:
            'PERFUMIA Gift Box QR Batch',
          Author:
            'PERFUMIA',
          Subject:
            'Pre-generated physical gift box QR codes',
        },
      });

    const finished =
      new Promise<Buffer>(
        (
          resolve,
          reject,
        ) => {
          document.on(
            'data',
            (chunk: Buffer) =>
              chunks.push(
                Buffer.from(
                  chunk,
                ),
              ),
          );
          document.on(
            'end',
            () =>
              resolve(
                Buffer.concat(
                  chunks,
                ),
              ),
          );
          document.on(
            'error',
            reject,
          );
        },
      );

    for (
      const entry
      of entries
    ) {
      document.addPage({
        size: [
          width,
          height,
        ],
        margin:
          0,
      });

      const minSide =
        Math.min(
          width,
          height,
        );

      const blush =
        backgroundColor;
      const gold =
        '#B8873B';
      const black =
        '#000000';
      const white =
        '#FFFFFF';

      document
        .rect(
          0,
          0,
          width,
          height,
        )
        .fill(
          blush,
        );

      const frameInset =
        minSide * 0.045;

      document
        .lineWidth(
          Math.max(
            0.9,
            minSide * 0.0018,
          ),
        )
        .strokeColor(
          gold,
        )
        .rect(
          frameInset,
          frameInset,
          width -
            2 * frameInset,
          height -
            2 * frameInset,
        )
        .stroke();

      this.drawLotus(
        document,
        width / 2,
        height * 0.185,
        minSide * 0.085,
        gold,
      );

      const brandSize =
        Math.max(
          15,
          Math.min(
            42,
            minSide * 0.071,
          ),
        );

      document
        .fillColor(
          gold,
        )
        .font(
          'Times-Roman',
        )
        .fontSize(
          brandSize,
        )
        .text(
          'PERFUMIA',
          0,
          height * 0.275,
          {
            width,
            align:
              'center',
            characterSpacing:
              Math.max(
                0.2,
                minSide * 0.0009,
              ),
          },
        );

      const qrPng =
        await QRCode.toBuffer(
          entry.url,
          {
            type:
              'png',
            errorCorrectionLevel:
              'H',
            margin:
              2,
            width:
              1200,
            color: {
              dark:
                black,
              light:
                white,
            },
          },
        );

      const qrSize =
        Math.min(
          minSide * 0.30,
          height * 0.30,
        );
      const qrX =
        (width - qrSize) / 2;
      const qrY =
        height * 0.37;
      const qrBorder =
        Math.max(
          1,
          minSide * 0.0024,
        );

      document
        .fillColor(
          white,
        )
        .strokeColor(
          gold,
        )
        .lineWidth(
          qrBorder,
        )
        .rect(
          qrX - qrBorder,
          qrY - qrBorder,
          qrSize + 2 * qrBorder,
          qrSize + 2 * qrBorder,
        )
        .fillAndStroke();

      document.image(
        qrPng,
        qrX,
        qrY,
        {
          width:
            qrSize,
          height:
            qrSize,
        },
      );

      const ornamentY =
        height * 0.72;
      const lineWidth =
        minSide * 0.16;
      const gap =
        minSide * 0.065;

      document
        .strokeColor(
          gold,
        )
        .lineWidth(
          Math.max(
            0.7,
            minSide * 0.0016,
          ),
        )
        .moveTo(
          width / 2 -
            gap / 2 -
            lineWidth,
          ornamentY,
        )
        .lineTo(
          width / 2 -
            gap / 2,
          ornamentY,
        )
        .stroke()
        .moveTo(
          width / 2 +
            gap / 2,
          ornamentY,
        )
        .lineTo(
          width / 2 +
            gap / 2 +
            lineWidth,
          ornamentY,
        )
        .stroke();

      this.drawHeart(
        document,
        width / 2,
        ornamentY,
        Math.max(
          7,
          Math.min(
            14,
            minSide * 0.024,
          ),
        ),
        gold,
      );

      const scanSize =
        Math.max(
          9,
          Math.min(
            22,
            minSide * 0.033,
          ),
        );

      document
        .fillColor(
          gold,
        )
        .font(
          'Times-Roman',
        )
        .fontSize(
          scanSize,
        )
        .text(
          'S C A N   Y O U R   G I F T',
          0,
          height * 0.765,
          {
            width,
            align:
              'center',
          },
        );
    }

    document.end();

    return finished;
  }


  /**
   * Draws the small central heart ornament as vector paths so the PDF does not
   * depend on Unicode glyph support in the built-in PDF fonts.
   */
  private drawHeart(
    document: PDFKit.PDFDocument,
    centerX: number,
    centerY: number,
    size: number,
    color: string,
  ) {
    const top =
      centerY -
      size * 0.35;
    const bottom =
      centerY +
      size * 0.55;
    const left =
      centerX -
      size * 0.55;
    const right =
      centerX +
      size * 0.55;

    document
      .save()
      .fillColor(
        color,
      )
      .moveTo(
        centerX,
        bottom,
      )
      .bezierCurveTo(
        left,
        centerY + size * 0.12,
        left,
        top,
        centerX,
        centerY - size * 0.02,
      )
      .bezierCurveTo(
        right,
        top,
        right,
        centerY + size * 0.12,
        centerX,
        bottom,
      )
      .fill()
      .restore();
  }

  /**
   * Draws a small line-art lotus without needing an external image/font file.
   */
  private drawLotus(
    document: PDFKit.PDFDocument,
    centerX: number,
    centerY: number,
    size: number,
    color: string,
  ) {
    const x =
      centerX;
    const y =
      centerY;
    const half =
      size / 2;

    document
      .save()
      .strokeColor(
        color,
      )
      .lineWidth(
        Math.max(
          0.8,
          size * 0.035,
        ),
      );

    document
      .moveTo(
        x,
        y + half * 0.55,
      )
      .bezierCurveTo(
        x - half * 0.65,
        y + half * 0.25,
        x - half * 0.65,
        y - half * 0.55,
        x,
        y - half,
      )
      .bezierCurveTo(
        x + half * 0.65,
        y - half * 0.55,
        x + half * 0.65,
        y + half * 0.25,
        x,
        y + half * 0.55,
      )
      .stroke();

    document
      .moveTo(
        x,
        y + half * 0.55,
      )
      .bezierCurveTo(
        x - half * 0.92,
        y + half * 0.48,
        x - half * 1.10,
        y - half * 0.28,
        x - half * 0.98,
        y - half * 0.34,
      )
      .bezierCurveTo(
        x - half * 0.42,
        y - half * 0.30,
        x - half * 0.18,
        y + half * 0.18,
        x,
        y + half * 0.55,
      )
      .stroke();

    document
      .moveTo(
        x,
        y + half * 0.55,
      )
      .bezierCurveTo(
        x + half * 0.92,
        y + half * 0.48,
        x + half * 1.10,
        y - half * 0.28,
        x + half * 0.98,
        y - half * 0.34,
      )
      .bezierCurveTo(
        x + half * 0.42,
        y - half * 0.30,
        x + half * 0.18,
        y + half * 0.18,
        x,
        y + half * 0.55,
      )
      .stroke();

    document
      .moveTo(
        x,
        y + half * 0.55,
      )
      .bezierCurveTo(
        x - half * 0.35,
        y + half * 0.20,
        x - half * 0.25,
        y - half * 0.25,
        x - half * 0.18,
        y - half * 0.55,
      )
      .stroke();

    document
      .moveTo(
        x,
        y + half * 0.55,
      )
      .bezierCurveTo(
        x + half * 0.35,
        y + half * 0.20,
        x + half * 0.25,
        y - half * 0.25,
        x + half * 0.18,
        y - half * 0.55,
      )
      .stroke();

    document.restore();
  }

  private buildPublicGiftUrl(
    token: string,
  ) {
    const base =
      this.config.get<string>(
        'GIFT_PUBLIC_BASE_URL',
        'http://localhost:5173/q',
      );

    return `${base.replace(/\/+$/, '')}/${encodeURIComponent(token)}`;
  }

  private normalizeToken(
    rawToken: string,
  ) {
    const value =
      rawToken
        .trim()
        .toLowerCase();

    if (
      !UUID_PATTERN.test(
        value,
      )
    ) {
      throw new BadRequestException(
        'QR token must be a valid UUID',
      );
    }

    return value;
  }

  private cmToPoints(
    value: number,
  ) {
    return value * 72 / 2.54;
  }

  private formatDimension(
    value: number,
  ) {
    return Number.isInteger(
      value,
    )
      ? String(
          value,
        )
      : value
          .toFixed(
            2,
          )
          .replace(
            /0+$/,
            '',
          )
          .replace(
            /\.$/,
            '',
          );
  }

  private toTimestamp(
    value: unknown,
  ) {
    if (
      value &&
      typeof value ===
        'object' &&
      'epochMilliseconds' in value
    ) {
      return Number(
        (
          value as {
            epochMilliseconds: bigint | number;
          }
        ).epochMilliseconds,
      );
    }

    const parsed =
      Date.parse(
        String(
          value ?? '',
        ),
      );

    return Number.isNaN(
      parsed,
    )
      ? 0
      : parsed;
  }
}
