import { Temporal } from 'temporal-polyfill';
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
  PrismaService,
} from '../../prisma/prisma.service.js';
import {
  StorageService,
} from '../../storage/storage.service.js';
import {
  NotificationsService,
} from '../../user/notifications/notifications.service.js';

import {
  AdminSupportTicketsQueryDto,
} from './dto/admin-support-tickets-query.dto.js';
import {
  ReplyAdminSupportTicketDto,
} from './dto/reply-admin-support-ticket.dto.js';
import {
  UpdateAdminSupportTicketStatusDto,
} from './dto/update-admin-support-ticket-status.dto.js';

@Injectable()
export class AdminSupportTicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  async findAll(
    query: AdminSupportTicketsQueryDto,
  ) {
    const [
      tickets,
      users,
    ] = await Promise.all([
      this.prisma.db.orm.public.SupportTicket.all(),
      this.prisma.db.orm.public.User.all(),
    ]);

    const userMap =
      new Map(
        users.map(
          (user) => [
            user.id,
            user,
          ],
        ),
      );

    let results =
      tickets.map(
        (ticket) => ({
          ...ticket,
          customerType:
            ticket.userId
              ? 'registered'
              : 'guest',
          user:
            ticket.userId
              ? this.sanitizeUser(
                  userMap.get(
                    ticket.userId,
                  ) ?? null,
                )
              : null,
        }),
      );

    if (query.status) {
      results =
        results.filter(
          (ticket) =>
            ticket.status ===
            query.status,
        );
    }

    if (query.category) {
      results =
        results.filter(
          (ticket) =>
            ticket.category ===
            query.category,
        );
    }

    if (
      query.customerType ===
      'registered'
    ) {
      results =
        results.filter(
          (ticket) =>
            ticket.userId !== null,
        );
    }

    if (
      query.customerType ===
      'guest'
    ) {
      results =
        results.filter(
          (ticket) =>
            ticket.userId === null,
        );
    }

    if (query.userId) {
      results =
        results.filter(
          (ticket) =>
            ticket.userId ===
            query.userId,
        );
    }

    if (query.orderId) {
      results =
        results.filter(
          (ticket) =>
            ticket.orderId ===
            query.orderId,
        );
    }

    const search =
      query.search
        ?.trim()
        .toLowerCase();

    if (search) {
      results =
        results.filter(
          (ticket) =>
            ticket.ticketNumber
              .toLowerCase()
              .includes(
                search,
              ) ||
            ticket.subject
              .toLowerCase()
              .includes(
                search,
              ) ||
            ticket.message
              .toLowerCase()
              .includes(
                search,
              ) ||
            ticket.requesterName
              ?.toLowerCase()
              .includes(
                search,
              ) === true ||
            ticket.requesterEmail
              ?.toLowerCase()
              .includes(
                search,
              ) === true ||
            ticket.adminReply
              ?.toLowerCase()
              .includes(
                search,
              ) === true,
        );
    }

    results.sort(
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
      results.length;
    const start =
      (page - 1) * limit;

    return {
      success: true,
      data:
        results.slice(
          start,
          start + limit,
        ),
      pagination: {
        page,
        limit,
        total,
        totalPages:
          Math.max(
            1,
            Math.ceil(
              total / limit,
            ),
          ),
      },
      summary: {
        total,
        open:
          results.filter(
            (ticket) =>
              ticket.status ===
              'OPEN',
          ).length,
        inProgress:
          results.filter(
            (ticket) =>
              ticket.status ===
              'IN_PROGRESS',
          ).length,
        resolved:
          results.filter(
            (ticket) =>
              ticket.status ===
              'RESOLVED',
          ).length,
        closed:
          results.filter(
            (ticket) =>
              ticket.status ===
              'CLOSED',
          ).length,
      },
    };
  }

  async findOne(
    id: string,
  ) {
    const ticket =
      await this.prisma.db.orm.public.SupportTicket
        .include(
          'attachments',
        )
        .where({
          id,
        })
        .first();

    if (!ticket) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    const [
      user,
      order,
      payment,
      attachments,
    ] = await Promise.all([
      ticket.userId
        ? this.prisma.db.orm.public.User.first({
            id:
              ticket.userId,
          })
        : Promise.resolve(
            null,
          ),
      ticket.orderId
        ? this.prisma.db.orm.public.Order.first({
            id:
              ticket.orderId,
          })
        : Promise.resolve(
            null,
          ),
      ticket.paymentId
        ? this.prisma.db.orm.public.Payment.first({
            id:
              ticket.paymentId,
          })
        : Promise.resolve(
            null,
          ),
      Promise.all(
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
      ),
    ]);

    return {
      success: true,
      ticket: {
        ...ticket,
        attachments,
      },
      customer: {
        type:
          ticket.userId
            ? 'registered'
            : 'guest',
        user:
          this.sanitizeUser(
            user,
          ),
        requesterName:
          ticket.requesterName,
        requesterEmail:
          ticket.requesterEmail,
      },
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
      payment:
        payment
          ? {
              id:
                payment.id,
              status:
                payment.status,
              amount:
                payment.amount,
              currency:
                payment.currency,
            }
          : null,
    };
  }

  async updateStatus(
    id: string,
    dto: UpdateAdminSupportTicketStatusDto,
  ) {
    const ticket =
      await this.ensureExists(
        id,
      );

    if (
      ticket.status ===
      dto.status
    ) {
      return {
        success: true,
        ticket,
        idempotent:
          true,
      };
    }

    if (
      ticket.status ===
        'CLOSED' &&
      dto.status ===
        'IN_PROGRESS'
    ) {
      throw new ConflictException(
        'A closed ticket must be reopened to OPEN before IN_PROGRESS',
      );
    }

    const resolved =
      dto.status ===
        'RESOLVED' ||
      dto.status ===
        'CLOSED';

    const updated =
      await this.prisma.db.orm.public.SupportTicket
        .where({
          id,
        })
        .update({
          status:
            dto.status,
          resolvedAt:
            resolved
              ? ticket.resolvedAt ??
                Temporal.Now.instant()
              : null,
        });

    if (!updated) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    await this.notifyUser(
      updated,
      `Support ticket ${updated.ticketNumber} is now ${updated.status.replace(/_/g, ' ').toLowerCase()}.`,
      `support-status:${updated.id}:${updated.status}`,
    );

    return {
      success: true,
      ticket:
        updated,
      idempotent:
        false,
    };
  }

  async reply(
    id: string,
    dto: ReplyAdminSupportTicketDto,
  ) {
    const ticket =
      await this.ensureExists(
        id,
      );

    if (
      ticket.status ===
      'CLOSED'
    ) {
      throw new ConflictException(
        'A closed support ticket cannot be replied to',
      );
    }

    const reply =
      dto.reply.trim();

    if (!reply) {
      throw new BadRequestException(
        'Reply cannot be empty',
      );
    }

    const nextStatus =
      dto.resolve
        ? 'RESOLVED'
        : ticket.status ===
          'OPEN'
          ? 'IN_PROGRESS'
          : ticket.status;

    const updated =
      await this.prisma.db.orm.public.SupportTicket
        .where({
          id,
        })
        .update({
          adminReply:
            reply,
          status:
            nextStatus,
          resolvedAt:
            nextStatus ===
            'RESOLVED'
              ? ticket.resolvedAt ??
                Temporal.Now.instant()
              : ticket.resolvedAt,
        });

    if (!updated) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    await this.notifyUser(
      updated,
      `PERFUMIA replied to support ticket ${updated.ticketNumber}.`,
      `support-reply:${updated.id}:${this.toTimestamp(updated.updatedAt)}`,
    );

    return {
      success: true,
      ticket:
        updated,
    };
  }

  private async ensureExists(
    id: string,
  ) {
    const ticket =
      await this.prisma.db.orm.public.SupportTicket.first({
        id,
      });

    if (!ticket) {
      throw new NotFoundException(
        'Support ticket not found',
      );
    }

    return ticket;
  }

  private async notifyUser(
    ticket: {
      id: string;
      ticketNumber: string;
      userId: string | null;
      orderId: string | null;
    },
    message: string,
    dedupeKey: string,
  ) {
    if (!ticket.userId) {
      return;
    }

    await this.notifications.create({
      userId:
        ticket.userId,
      orderId:
        ticket.orderId,
      type:
        'SUPPORT',
      title:
        'Support ticket update',
      message,
      dedupeKey,
    });
  }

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

  private sanitizeUser(
    user: any | null,
  ) {
    if (!user) {
      return null;
    }

    return {
      id:
        user.id,
      email:
        user.email,
      name:
        user.name,
      role:
        user.role,
      deletedAt:
        user.deletedAt,
      createdAt:
        user.createdAt,
    };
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
