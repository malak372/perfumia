import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';
import {
  randomBytes,
} from 'node:crypto';

import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';

const MAX_ATTACHMENT_BYTES =
  10 * 1024 * 1024;

const MIME_TO_TYPE = new Map<string, 'IMAGE' | 'AUDIO' | 'FILE'>([
  ['image/jpeg', 'IMAGE'],
  ['image/png', 'IMAGE'],
  ['image/webp', 'IMAGE'],
  ['audio/webm', 'AUDIO'],
  ['audio/mpeg', 'AUDIO'],
  ['audio/mp4', 'AUDIO'],
  ['audio/wav', 'AUDIO'],
  ['audio/x-wav', 'AUDIO'],
  ['application/pdf', 'FILE'],
]);

/**
 * Creates and retrieves user support tickets, validates linked orders and payments, and manages private support attachments.
 *
 * @author Malak
 */
@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Creates a support ticket after validating ownership of any linked order or payment.
   */
  async create(
    user: any,
    dto: CreateTicketDto,
  ) {
    if (dto.orderId) {
      const order =
        await this.prisma.db.orm.public.Order.first({
          id:
            dto.orderId,
          userId:
            user.id,
        });

      if (!order) {
        throw new NotFoundException(
          'Order not found',
        );
      }
    }

    if (dto.paymentId) {
      const payment =
        await this.prisma.db.orm.public.Payment.first({
          id:
            dto.paymentId,
          userId:
            user.id,
        });

      if (!payment) {
        throw new NotFoundException(
          'Payment not found',
        );
      }
    }

    return this.prisma.db.orm.public.SupportTicket.create({
      ticketNumber:
        `TKT-${Date.now()}-${randomBytes(2)
          .toString('hex')
          .toUpperCase()}`,
      userId:
        user.id,
      requesterName:
        user.name ?? null,
      requesterEmail:
        user.email,
      orderId:
        dto.orderId ?? null,
      paymentId:
        dto.paymentId ?? null,
      category:
        dto.category,
      subject:
        dto.subject,
      message:
        dto.message,
      status:
        'OPEN',
    });
  }

  /**
   * Returns support tickets owned by the authenticated user.
   */
  list(userId: string) {
    return this.prisma.db.orm.public.SupportTicket
      .where({
        userId,
      })
      .orderBy((ticket) =>
        ticket.createdAt.desc(),
      )
      .all();
  }

  /**
   * Returns one support ticket and its attachments after ownership validation.
   */
  async get(
    userId: string,
    id: string,
  ) {
    const ticket =
      await this.prisma.db.orm.public.SupportTicket
        .include('attachments')
        .where({
          id,
          userId,
        })
        .first();

    if (!ticket) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    const attachments =
      await Promise.all(
        (ticket.attachments ?? []).map(
          async (attachment: any) => ({
            id:
              attachment.id,
            type:
              attachment.type,
            fileName:
              attachment.fileName,
            mimeType:
              attachment.mimeType,
            sizeBytes:
              attachment.sizeBytes,
            createdAt:
              attachment.createdAt,
            url:
              await this.signedAttachmentUrl(
                attachment.storagePath,
              ),
          }),
        ),
      );

    return {
      ...ticket,
      attachments,
    };
  }

  /**
   * Uploads a private support attachment and associates it with an owned ticket.
   */
  async addAttachment(
    userId: string,
    ticketId: string,
    file:
      | {
          originalname?: string;
          mimetype?: string;
          size?: number;
          buffer?: Buffer;
        }
      | undefined,
  ) {
    const ticket =
      await this.prisma.db.orm.public.SupportTicket.first({
        id:
          ticketId,
        userId,
      });

    if (!ticket) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    if (
      ticket.status ===
      'CLOSED'
    ) {
      throw new BadRequestException(
        'Attachments cannot be added to a closed ticket',
      );
    }

    if (
      !file?.buffer ||
      !file.mimetype
    ) {
      throw new BadRequestException(
        'Attachment file is required',
      );
    }

    if (
      file.buffer.byteLength >
      MAX_ATTACHMENT_BYTES
    ) {
      throw new BadRequestException(
        'Attachment must be 10 MB or smaller',
      );
    }

    const type =
      MIME_TO_TYPE.get(
        file.mimetype,
      );

    if (!type) {
      throw new BadRequestException(
        'Unsupported attachment type',
      );
    }

    const bucket =
      this.config.get<string>(
        'SUPPORT_ATTACHMENTS_BUCKET',
        'support-attachments',
      );

    const extension =
      this.safeExtension(
        file.originalname,
        file.mimetype,
      );

    const storagePath =
      `${ticket.ticketNumber}/${Date.now()}-${randomBytes(8)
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

    let attachment: any;

    try {
      attachment =
        await this.prisma.db.orm.public.SupportTicketAttachment.create({
          ticketId:
            ticket.id,
          type,
          fileName:
            this.safeFileName(
              file.originalname,
            ),
          mimeType:
            file.mimetype,
          storagePath,
          sizeBytes:
            file.buffer.byteLength,
        });
    } catch (error) {
      try {
        await this.storage.removeFile(
          bucket,
          storagePath,
        );
      } catch {
        // Best-effort cleanup when DB persistence fails.
      }

      throw error;
    }

    return {
      id:
        attachment.id,
      type:
        attachment.type,
      fileName:
        attachment.fileName,
      mimeType:
        attachment.mimeType,
      sizeBytes:
        attachment.sizeBytes,
      createdAt:
        attachment.createdAt,
      url:
        await this.signedAttachmentUrl(
          attachment.storagePath,
        ),
    };
  }

  /**
   * Creates a temporary signed URL for a private support attachment.
   */
  private async signedAttachmentUrl(
    storagePath: string,
  ) {
    const bucket =
      this.config.get<string>(
        'SUPPORT_ATTACHMENTS_BUCKET',
        'support-attachments',
      );

    const result =
      await this.storage.createSignedUrl(
        bucket,
        storagePath,
        3600,
      );

    return result.signedUrl ?? null;
  }

  /**
   * Sanitizes an uploaded filename before creating its storage path.
   */
  private safeFileName(
    fileName?: string,
  ) {
    if (!fileName) {
      return null;
    }

    return fileName
      .replace(/[^\p{L}\p{N}._ -]/gu, '_')
      .slice(0, 180);
  }

  /**
   * Returns a safe normalized file extension for an uploaded attachment.
   */
  private safeExtension(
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

    const fallback: Record<string, string> = {
      'image/jpeg':
        '.jpg',
      'image/png':
        '.png',
      'image/webp':
        '.webp',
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
      'application/pdf':
        '.pdf',
    };

    return (
      fallback[mimeType] ??
      '.bin'
    );
  }
}
