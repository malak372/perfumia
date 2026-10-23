import { Temporal } from 'temporal-polyfill';
/**
 * @file admin-contact-messages.service.ts
 * @description
 * Provides administrative contact message management
 * logic for the PERFUMIA system.
 *
 * Supports messages submitted by both registered users
 * and visitors without accounts.
 *
 * @author Eman
 */

import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    NotFoundException,
    ServiceUnavailableException,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';
import { EmailService } from '../../email/email.service.js';

import {
    AdminContactMessagesQueryDto,
} from './dto/admin-contact-messages-query.dto.js';

import {
    ReplyContactMessageDto,
} from './dto/reply-contact-message.dto.js';

import {
    UpdateContactMessageStatusDto,
} from './dto/update-contact-message-status.dto.js';

@Injectable()
export class AdminContactMessagesService {
    private readonly logger = new Logger(AdminContactMessagesService.name);
    // Stops two simultaneous sends in the same NestJS process.
    private readonly sendingReplies = new Set<string>();

    constructor(
        private readonly prisma: PrismaService,
        private readonly email: EmailService,
    ) { }

    /**
     * Retrieves contact messages with administrative
     * filtering, searching, and pagination.
     */
    async findAll(
        query: AdminContactMessagesQueryDto,
    ) {
        const [
            messages,
            users,
        ] = await Promise.all([
            this.prisma.db.orm.public.ContactMessage.all(),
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
            messages.map(
                (message) => ({
                    ...message,

                    customerType:
                        message.userId
                            ? 'registered'
                            : 'guest',

                    user:
                        message.userId
                            ? this.sanitizeUser(
                                userMap.get(
                                    message.userId,
                                ) ?? null,
                            )
                            : null,
                }),
            );

        if (query.status) {
            results =
                results.filter(
                    (message) =>
                        message.status ===
                        query.status,
                );
        }

        if (
            query.customerType ===
            'registered'
        ) {
            results =
                results.filter(
                    (message) =>
                        message.userId !==
                        null,
                );
        }

        if (
            query.customerType ===
            'guest'
        ) {
            results =
                results.filter(
                    (message) =>
                        message.userId ===
                        null,
                );
        }

        if (query.userId) {
            results =
                results.filter(
                    (message) =>
                        message.userId ===
                        query.userId,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            if (search) {
                results =
                    results.filter(
                        (message) =>
                            message.name
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||

                            message.email
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||

                            message.subject
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||

                            message.message
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||

                            message.adminReply
                                ?.toLowerCase()
                                .includes(
                                    search,
                                ) === true,
                    );
            }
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

        return this.paginate(
            results,
            query.page,
            query.limit,
        );
    }

    /**
     * Retrieves a specific contact message.
     *
     * A NEW message becomes READ when an
     * administrator opens it.
     */
    async findOne(
        id: string,
    ) {
        let message =
            await this.ensureExists(
                id,
            );

        if (
            message.status ===
            'NEW'
        ) {
            const updated =
                await this.prisma.db.orm.public.ContactMessage
                    .where({
                        id,
                    })
                    .update({
                        status:
                            'READ',
                    });

            if (updated) {
                message =
                    updated;
            }
        }

        const user =
            message.userId
                ? await this.prisma.db.orm.public.User.first({
                    id:
                        message.userId,
                })
                : null;

        return {
            success: true,

            message,

            customer: {
                type:
                    message.userId
                        ? 'registered'
                        : 'guest',

                user:
                    this.sanitizeUser(
                        user,
                    ),

                name:
                    message.name,

                email:
                    message.email,
            },
        };
    }

    /**
     * Updates the administrative status
     * of a contact message.
     */
    async updateStatus(
        id: string,
        dto: UpdateContactMessageStatusDto,
    ) {
        if (this.sendingReplies.has(id)) {
            throw new ConflictException('A contact reply is currently being sent. Please try again.');
        }
        const message =
            await this.ensureExists(
                id,
            );

        if (
            message.status ===
            dto.status
        ) {
            throw new BadRequestException(
                `Contact message is already in ${dto.status} status`,
            );
        }

        if (
            message.status ===
            'REPLIED' &&
            dto.status ===
            'NEW'
        ) {
            throw new ConflictException(
                'A replied contact message cannot be returned to NEW status',
            );
        }

        if (
            message.status ===
            'CLOSED' &&
            dto.status ===
            'NEW'
        ) {
            throw new ConflictException(
                'A closed contact message cannot be returned directly to NEW status',
            );
        }

        const updated =
            await this.prisma.db.orm.public.ContactMessage
                .where({
                    id,
                })
                .update({
                    status:
                        dto.status,
                });

        if (!updated) {
            throw new NotFoundException(
                'Contact message not found',
            );
        }

        return {
            success: true,
            message: updated,
        };
    }

    /**
     * Saves the reply and submits it to the sender's email address.
     * Restores the previous status if the email provider rejects the message.
     */
    async reply(id: string, dto: ReplyContactMessageDto) {
        const reply = dto.reply?.trim();
        if (!reply) {
            throw new BadRequestException('Reply cannot be empty');
        }
        if (this.sendingReplies.has(id)) {
            throw new ConflictException('This reply is already being sent. Please try again shortly.');
        }
        this.sendingReplies.add(id);
        try {
            const message = await this.ensureExists(id);
            if (message.status === 'CLOSED') {
                throw new ConflictException('A closed contact message cannot be replied to');
            }
            if (!message.email?.trim()) {
                throw new BadRequestException('This message does not have a recipient email address');
            }

            // The same reply is not automatically resent: protects against a
            // double-click or a retry after an already completed request.
            if (message.status === 'REPLIED' && message.adminReply === reply) {
                return { success: true, message, alreadySaved: true, emailSent: false };
            }

            // Save first: never send a reply if the database is unable to
            // persist it (the original UI showed a 500 on this update).
            // Restore the original state if the email provider rejects it.
            let updated;
            try {
                updated = await this.prisma.db.orm.public.ContactMessage
                    .where({ id })
                    .update({ adminReply: reply, repliedAt: Temporal.Now.instant(), status: 'REPLIED' });
            } catch (error) {
                // Log only error type/code; database errors can contain personal data.
                const safeCode = (error as { code?: unknown })?.code;
                this.logger.error(`Contact reply database update failed: ${error instanceof Error ? error.name : 'unknown'}${typeof safeCode === 'string' ? ` (${safeCode})` : ''}`);
                throw new ServiceUnavailableException('Unable to save your reply in the database. Check the API logs and try again.');
            }
            if (!updated) {
                throw new NotFoundException('Contact message not found');
            }
            try {
                await this.email.sendContactReply({
                    to: message.email.trim(),
                    customerName: message.name,
                    originalSubject: message.subject,
                    originalMessage: message.message,
                    reply,
                });
            } catch (error) {
                try {
                    await this.prisma.db.orm.public.ContactMessage
                        .where({ id })
                        .update({
                            adminReply: message.adminReply ?? null,
                            repliedAt: message.repliedAt ?? null,
                            status: message.status,
                        });
                } catch {
                    this.logger.error('Failed to restore contact message after email delivery failed; manual review required.');
                    throw new ServiceUnavailableException(
                        'Email delivery failed and the reply status could not be restored. Check the contact message before retrying.',
                    );
                }
                throw error;
            }
            return { success: true, message: updated, emailSent: true };
        } finally {
            this.sendingReplies.delete(id);
        }
    }

    /**
     * Ensures that a contact message exists.
     */
    private async ensureExists(
        id: string,
    ) {
        const message =
            await this.prisma.db.orm.public.ContactMessage.first({
                id,
            });

        if (!message) {
            throw new NotFoundException(
                'Contact message not found',
            );
        }

        return message;
    }

    /**
     * Removes account security information
     * before returning registered-user data.
     */
    private sanitizeUser(
        user: any,
    ) {
        if (!user) {
            return null;
        }

        const {
            failedLoginAttempts,
            lockLevel,
            lockedUntil,
            lastFailedLoginAt,
            ...safeUser
        } = user;

        return safeUser;
    }

    /**
     * Converts ORM date-like values into
     * timestamps for sorting.
     */
    private toTimestamp(
        value: unknown,
    ) {
        const timestamp =
            new Date(
                String(
                    value,
                ),
            ).getTime();

        return Number.isNaN(
            timestamp,
        )
            ? 0
            : timestamp;
    }

    /**
     * Creates a paginated response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
    ) {
        const total =
            records.length;

        const totalPages =
            total === 0
                ? 0
                : Math.ceil(
                    total /
                    limit,
                );

        const page =
            totalPages === 0
                ? 1
                : Math.min(
                    requestedPage,
                    totalPages,
                );

        const start =
            (page - 1) *
            limit;

        return {
            success: true,

            pagination: {
                page,
                limit,
                total,
                totalPages,

                hasNextPage:
                    page <
                    totalPages,

                hasPreviousPage:
                    page >
                    1,
            },

            messages:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }
}