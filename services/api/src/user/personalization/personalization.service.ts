import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';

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

/**
 * Creates gift-message records, secure QR URLs, public gift payloads, and printer-ready personalization data.
 *
 * @author Malak
 */
@Injectable()
export class PersonalizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Creates the gift-message record and secure QR data inside an existing order transaction.
   */
  async createForOrderInTransaction(
    tx: DbTransaction,
    input: {
      orderId: string;
      type: GiftMessageType;
      messageText?: string | null;
    },
  ) {
    const existing =
      await tx.orm.public.GiftMessage.first({
        orderId: input.orderId,
      });

    if (existing) {
      if (existing.qrUrl) {
        return existing;
      }

      return tx.orm.public.GiftMessage
        .where({
          id: existing.id,
        })
        .update({
          qrUrl:
            this.buildGiftUrl(
              existing.qrToken,
            ),
        });
    }

    const created =
      await tx.orm.public.GiftMessage.create({
        orderId: input.orderId,
        type: input.type,
        messageText:
          input.messageText ?? null,
      });

    const qrUrl =
      this.buildGiftUrl(
        created.qrToken,
      );

    return tx.orm.public.GiftMessage
      .where({
        id: created.id,
      })
      .update({
        qrUrl,
      });
  }

  /**
   * Resolves a public gift page from its secure QR token without exposing order identifiers.
   */
  async getPublicGift(
    qrToken: string,
  ) {
    const gift =
      await this.prisma.db.orm.public.GiftMessage
        .include('order')
        .where({
          qrToken,
        })
        .first();

    if (!gift) {
      throw new NotFoundException(
        'Gift not found',
      );
    }

    const preference =
      await this.prisma.db.orm.public.GiftPreference.first({
        id: gift.order.preferenceId,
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
   * Builds the personalized text and QR values required by the printing hardware.
   */
  buildPrinterPayload(
    input: {
      recipientName?: string | null;
      qrUrl: string;
    },
  ) {
    const cleanName =
      input.recipientName
        ?.trim()
        .replace(/\s+/g, ' ')
        .slice(0, 40);

    return {
      recipientLine:
        cleanName
          ? `For ${cleanName} ♡`
          : 'For you ♡',
      qrValue:
        input.qrUrl,
      scanLine:
        'Scan your gift',
      brandLine:
        'PERFUMIA',
    };
  }

  /**
   * Builds the public QR destination URL from the configured base URL.
   */
  private buildGiftUrl(
    qrToken: string,
  ) {
    const configured =
      this.config.get<string>(
        'GIFT_PUBLIC_BASE_URL',
        'http://localhost:3000/gift',
      );

    const base =
      configured.replace(/\/+$/, '');

    return `${base}/${encodeURIComponent(qrToken)}`;
  }
}
