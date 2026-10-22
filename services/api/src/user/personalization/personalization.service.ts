import { Temporal } from 'temporal-polyfill';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';
import {
  randomBytes,
} from 'node:crypto';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';

/**
 * Database transaction type used for atomic business operations.
 *
 * @author Malak
 */
type DbTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

/**
 * Supported gift personalization message types.
 *
 * @author Malak
 */
type GiftMessageType =
  | 'NONE'
  | 'TEXT'
  | 'VOICE';

const MAX_VOICE_BYTES =
  10 * 1024 * 1024;

const SUPPORTED_VOICE_MIME_TYPES =
  new Set([
    'audio/webm',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
  ]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Manages digital gift personalization, voice-message storage, public gift
 * pages, and association of the QR code that is already printed on the box.
 *
 * The updated PERFUMIA flow does NOT generate or print a QR for each order.
 * Instead, the physical box already carries a QR code. The QR camera scans
 * that code during preparation and the backend associates its token with the
 * order's GiftMessage record.
 *
 * @author Malak
 */
@Injectable()
export class PersonalizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly storage: StorageService,
    private readonly guestAccess: GuestAccessService,
  ) {}

  /**
   * Creates or normalizes the gift-message record inside an existing order transaction.
   * QR data intentionally remains empty until the physical box QR is scanned.
   */
  async createForOrderInTransaction(
    tx: DbTransaction,
    input: {
      orderId: string;
      type: GiftMessageType;
      messageText?: string | null;
    },
  ) {
    const cleanText =
      input.messageText?.trim() || null;

    if (
      input.type === 'TEXT' &&
      !cleanText
    ) {
      throw new BadRequestException(
        'messageText is required when giftMessageType is TEXT',
      );
    }

    if (
      input.type !== 'TEXT' &&
      input.type !== 'VOICE' &&
      cleanText
    ) {
      throw new BadRequestException(
        'messageText is allowed with TEXT or VOICE personalization',
      );
    }

    const existing =
      await tx.orm.public.GiftMessage.first({
        orderId: input.orderId,
      });

    if (existing) {
      return tx.orm.public.GiftMessage
        .where({
          id: existing.id,
        })
        .update({
          type: input.type,
          messageText:
            cleanText,
        });
    }

    return tx.orm.public.GiftMessage.create({
      orderId: input.orderId,
      type: input.type,
      messageText:
        cleanText,
      audioStoragePath:
        null,
      qrToken:
        null,
      qrUrl:
        null,
      qrAssociatedAt:
        null,
    });
  }

  /**
   * Uploads or replaces the private voice message for an owned VOICE order.
   * Supports authenticated users and guest orders protected by X-Guest-Token.
   */
  async uploadVoiceForOrder(
    user: any | null,
    orderId: string,
    guestToken: string | undefined,
    file:
      | {
          originalname?: string;
          mimetype?: string;
          size?: number;
          buffer?: Buffer;
        }
      | undefined,
  ) {
    const order =
      await this.prisma.db.orm.public.Order
        .include('giftMessage')
        .where({
          id: orderId,
        })
        .first();

    if (!order) {
      throw new NotFoundException(
        'Order not found',
      );
    }

    if (order.userId) {
      if (
        !user ||
        user.id !== order.userId
      ) {
        throw new ForbiddenException(
          'Order does not belong to this user',
        );
      }
    } else {
      await this.guestAccess.assertPreferenceToken(
        order.preferenceId,
        guestToken,
      );
    }

    if (!order.giftMessage) {
      throw new NotFoundException(
        'Gift personalization not found',
      );
    }

    if (
      order.giftMessage.type !==
      'VOICE'
    ) {
      throw new BadRequestException(
        'This order is not configured for a voice message',
      );
    }

    if (
      [
        'PROCESSING',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
      ].includes(
        order.status,
      )
    ) {
      throw new BadRequestException(
        'Voice message can no longer be changed for this order',
      );
    }

    if (
      !file?.buffer ||
      !file.mimetype
    ) {
      throw new BadRequestException(
        'Voice file is required',
      );
    }

    if (
      file.buffer.byteLength >
      MAX_VOICE_BYTES
    ) {
      throw new BadRequestException(
        'Voice message must be 10 MB or smaller',
      );
    }

    if (
      !SUPPORTED_VOICE_MIME_TYPES.has(
        file.mimetype,
      )
    ) {
      throw new BadRequestException(
        'Unsupported voice-message format',
      );
    }

    const bucket =
      this.config.get<string>(
        'GIFT_VOICE_BUCKET',
        'gift-voice-messages',
      );

    const extension =
      this.voiceExtension(
        file.originalname,
        file.mimetype,
      );

    const storagePath =
      `${order.orderNumber}/${Date.now()}-${randomBytes(8)
        .toString('hex')}${extension}`;

    await this.storage.uploadFile({
      bucket,
      path:
        storagePath,
      buffer:
        file.buffer,
      contentType:
        file.mimetype,
      upsert:
        false,
    });

    const previousPath =
      order.giftMessage.audioStoragePath;

    let updated: any;

    try {
      updated =
        await this.prisma.db.orm.public.GiftMessage
          .where({
            id:
              order.giftMessage.id,
          })
          .update({
            audioStoragePath:
              storagePath,
          });
    } catch (error) {
      try {
        await this.storage.removeFile(
          bucket,
          storagePath,
        );
      } catch {
        // Best-effort cleanup if DB persistence fails.
      }

      throw error;
    }

    if (
      previousPath &&
      previousPath !== storagePath
    ) {
      try {
        await this.storage.removeFile(
          bucket,
          previousPath,
        );
      } catch {
        // The new file is already active; stale-file cleanup is best effort.
      }
    }

    return {
      orderId:
        order.id,
      type:
        updated.type,
      voiceReady:
        true,
      uploadedAt:
        Temporal.Now.instant(),
    };
  }

  /**
   * Associates a scanned pre-printed box QR with an order's gift message.
   * This operation is transaction-safe and idempotent for the same token.
   */
  async associateScannedQrInTransaction(
    tx: DbTransaction,
    input: {
      orderId: string;
      qrValue: string;
    },
  ) {
    const qrToken =
      this.extractQrToken(
        input.qrValue,
      );

    const gift =
      await tx.orm.public.GiftMessage.first({
        orderId:
          input.orderId,
      });

    if (!gift) {
      throw new NotFoundException(
        'Gift personalization not found',
      );
    }

    // The token must have been generated before printing and stored by the
    // admin-side QR generator. Random UUIDs are not accepted anymore.
    const boxQr =
      await tx.orm.public.QrCode.first({
        token:
          qrToken,
      });

    if (!boxQr) {
      throw new BadRequestException(
        'This QR was not generated by PERFUMIA',
      );
    }

    if (gift.qrToken) {
      if (
        gift.qrToken !==
        qrToken
      ) {
        throw new BadRequestException(
          'A different box QR is already associated with this order',
        );
      }

      if (
        boxQr.giftId &&
        boxQr.giftId !== gift.id
      ) {
        throw new BadRequestException(
          'This box QR is already associated with another order',
        );
      }

      return {
        giftMessage:
          gift,
        qrToken,
        qrUrl:
          gift.qrUrl ??
          this.buildGiftUrl(
            qrToken,
          ),
        idempotent:
          true,
      };
    }

    if (
      boxQr.giftId &&
      boxQr.giftId !== gift.id
    ) {
      throw new BadRequestException(
        'This box QR is already associated with another order',
      );
    }

    const qrUrl =
      this.buildGiftUrl(
        qrToken,
      );

    const associatedAt =
      Temporal.Now.instant();

    const updatedQr =
      await tx.orm.public.QrCode
        .where({
          id:
            boxQr.id,
          giftId:
            null,
        })
        .update({
          giftId:
            gift.id,
          assignedAt:
            associatedAt,
        });

    if (!updatedQr) {
      const currentQr =
        await tx.orm.public.QrCode.first({
          id:
            boxQr.id,
        });

      if (
        currentQr?.giftId !==
        gift.id
      ) {
        throw new BadRequestException(
          'This box QR was assigned concurrently',
        );
      }
    }

    const updated =
      await tx.orm.public.GiftMessage
        .where({
          id:
            gift.id,
          qrToken:
            null,
        })
        .update({
          qrToken,
          qrUrl,
          qrAssociatedAt:
            associatedAt,
        });

    if (!updated) {
      throw new BadRequestException(
        'Gift QR association changed concurrently',
      );
    }

    return {
      giftMessage:
        updated,
      qrToken,
      qrUrl,
      idempotent:
        false,
    };
  }

  /**
   * Resolves public gift content from the token encoded in the physical box QR.
   */
  async getPublicGift(
    qrToken: string,
  ) {
    if (
      !UUID_PATTERN.test(
        qrToken,
      )
    ) {
      throw new NotFoundException(
        'Gift not found',
      );
    }

    const boxQr =
      await this.prisma.db.orm.public.QrCode.first({
        token:
          qrToken,
      });

    if (!boxQr?.giftId) {
      throw new NotFoundException(
        'Gift not found',
      );
    }

    const gift =
      await this.prisma.db.orm.public.GiftMessage
        .include('order')
        .where({
          id:
            boxQr.giftId,
        })
        .first();

    if (!gift) {
      throw new NotFoundException(
        'Gift not found',
      );
    }

    const preference =
      await this.prisma.db.orm.public.GiftPreference.first({
        id:
          gift.order.preferenceId,
      });

    let audioUrl:
      | string
      | null = null;

    if (gift.audioStoragePath) {
      const bucket =
        this.config.get<string>(
          'GIFT_VOICE_BUCKET',
          'gift-voice-messages',
        );

      const signed =
        await this.storage.createSignedUrl(
          bucket,
          gift.audioStoragePath,
          3600,
        );

      audioUrl =
        signed.signedUrl ?? null;
    }

    return {
      recipientName:
        preference?.recipientName ?? null,
      type:
        gift.type,
      messageText:
        gift.messageText,
      audioUrl,
      brand:
        'PERFUMIA',
    };
  }

  /**
   * Extracts and validates the token from either a raw UUID scan or the full
   * PERFUMIA public gift URL printed on the box.
   */
  private extractQrToken(
    qrValue: string,
  ) {
    const value =
      qrValue.trim();

    if (
      UUID_PATTERN.test(
        value,
      )
    ) {
      return value.toLowerCase();
    }

    let scannedUrl: URL;
    let configuredUrl: URL;

    try {
      scannedUrl =
        new URL(value);

      configuredUrl =
        new URL(
          this.publicGiftBaseUrl(),
        );
    } catch {
      throw new BadRequestException(
        'Scanned QR is not a valid PERFUMIA gift QR',
      );
    }

    if (
      scannedUrl.origin !==
      configuredUrl.origin
    ) {
      throw new BadRequestException(
        'Scanned QR does not belong to PERFUMIA',
      );
    }

    const basePath =
      configuredUrl.pathname
        .replace(/\/+$/, '');

    const scannedPath =
      scannedUrl.pathname
        .replace(/\/+$/, '');

    if (
      !scannedPath.startsWith(
        `${basePath}/`,
      )
    ) {
      throw new BadRequestException(
        'Scanned QR does not match the configured gift URL',
      );
    }

    const token =
      decodeURIComponent(
        scannedPath.slice(
          basePath.length + 1,
        ),
      )
        .split('/')[0]
        ?.trim();

    if (
      !token ||
      !UUID_PATTERN.test(
        token,
      )
    ) {
      throw new BadRequestException(
        'Scanned QR does not contain a valid gift token',
      );
    }

    return token.toLowerCase();
  }

  /**
   * Builds the public QR destination URL from the configured base URL.
   */
  private buildGiftUrl(
    qrToken: string,
  ) {
    return `${this.publicGiftBaseUrl()}/${encodeURIComponent(qrToken)}`;
  }

  /**
   * Returns the normalized public gift-page base URL.
   */
  private publicGiftBaseUrl() {
    const configured =
      this.config.get<string>(
        'GIFT_PUBLIC_BASE_URL',
        'http://localhost:5173/q',
      );

    return configured.replace(
      /\/+$/,
      '',
    );
  }

  /**
   * Chooses a safe extension for supported audio uploads.
   */
  private voiceExtension(
    fileName: string | undefined,
    mimeType: string,
  ) {
    const fromName =
      fileName
        ?.match(/(\.[A-Za-z0-9]{1,8})$/)
        ?.[1]
        ?.toLowerCase();

    if (
      fromName &&
      /^[.][a-z0-9]{1,8}$/.test(
        fromName,
      )
    ) {
      return fromName;
    }

    const fallback:
      Record<string, string> = {
        'audio/webm':
          '.webm',
        'audio/mpeg':
          '.mp3',
        'audio/mp4':
          '.m4a',
        'audio/wav':
          '.wav',
        'audio/x-wav':
          '.wav',
        'audio/ogg':
          '.ogg',
      };

    return (
      fallback[mimeType] ??
      '.bin'
    );
  }
}
