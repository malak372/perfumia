var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService, } from '../../prisma/prisma.service.js';
let AdminContactMessagesService = class AdminContactMessagesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const [messages, users,] = await Promise.all([
            this.prisma.db.orm.public.ContactMessage.all(),
            this.prisma.db.orm.public.User.all(),
        ]);
        const userMap = new Map(users.map((user) => [
            user.id,
            user,
        ]));
        let results = messages.map((message) => ({
            ...message,
            customerType: message.userId
                ? 'registered'
                : 'guest',
            user: message.userId
                ? this.sanitizeUser(userMap.get(message.userId) ?? null)
                : null,
        }));
        if (query.status) {
            results =
                results.filter((message) => message.status ===
                    query.status);
        }
        if (query.customerType ===
            'registered') {
            results =
                results.filter((message) => message.userId !==
                    null);
        }
        if (query.customerType ===
            'guest') {
            results =
                results.filter((message) => message.userId ===
                    null);
        }
        if (query.userId) {
            results =
                results.filter((message) => message.userId ===
                    query.userId);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                results =
                    results.filter((message) => message.name
                        .toLowerCase()
                        .includes(search) ||
                        message.email
                            .toLowerCase()
                            .includes(search) ||
                        message.subject
                            .toLowerCase()
                            .includes(search) ||
                        message.message
                            .toLowerCase()
                            .includes(search) ||
                        message.adminReply
                            ?.toLowerCase()
                            .includes(search) === true);
            }
        }
        results.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return this.paginate(results, query.page, query.limit);
    }
    async findOne(id) {
        let message = await this.ensureExists(id);
        if (message.status ===
            'NEW') {
            const updated = await this.prisma.db.orm.public.ContactMessage
                .where({
                id,
            })
                .update({
                status: 'READ',
            });
            if (updated) {
                message =
                    updated;
            }
        }
        const user = message.userId
            ? await this.prisma.db.orm.public.User.first({
                id: message.userId,
            })
            : null;
        return {
            success: true,
            message,
            customer: {
                type: message.userId
                    ? 'registered'
                    : 'guest',
                user: this.sanitizeUser(user),
                name: message.name,
                email: message.email,
            },
        };
    }
    async updateStatus(id, dto) {
        const message = await this.ensureExists(id);
        if (message.status ===
            dto.status) {
            throw new BadRequestException(`Contact message is already in ${dto.status} status`);
        }
        if (message.status ===
            'REPLIED' &&
            dto.status ===
                'NEW') {
            throw new ConflictException('A replied contact message cannot be returned to NEW status');
        }
        if (message.status ===
            'CLOSED' &&
            dto.status ===
                'NEW') {
            throw new ConflictException('A closed contact message cannot be returned directly to NEW status');
        }
        const updated = await this.prisma.db.orm.public.ContactMessage
            .where({
            id,
        })
            .update({
            status: dto.status,
        });
        if (!updated) {
            throw new NotFoundException('Contact message not found');
        }
        return {
            success: true,
            message: updated,
        };
    }
    async reply(id, dto) {
        const message = await this.ensureExists(id);
        if (message.status ===
            'CLOSED') {
            throw new ConflictException('A closed contact message cannot be replied to');
        }
        const reply = dto.reply.trim();
        if (!reply) {
            throw new BadRequestException('Reply cannot be empty');
        }
        const repliedAt = new Date();
        const updated = await this.prisma.db.orm.public.ContactMessage
            .where({
            id,
        })
            .update({
            adminReply: reply,
            repliedAt,
            status: 'REPLIED',
        });
        if (!updated) {
            throw new NotFoundException('Contact message not found');
        }
        return {
            success: true,
            message: updated,
        };
    }
    async ensureExists(id) {
        const message = await this.prisma.db.orm.public.ContactMessage.first({
            id,
        });
        if (!message) {
            throw new NotFoundException('Contact message not found');
        }
        return message;
    }
    sanitizeUser(user) {
        if (!user) {
            return null;
        }
        const { failedLoginAttempts, lockLevel, lockedUntil, lastFailedLoginAt, ...safeUser } = user;
        return safeUser;
    }
    toTimestamp(value) {
        const timestamp = new Date(String(value)).getTime();
        return Number.isNaN(timestamp)
            ? 0
            : timestamp;
    }
    paginate(records, requestedPage, limit) {
        const total = records.length;
        const totalPages = total === 0
            ? 0
            : Math.ceil(total /
                limit);
        const page = totalPages === 0
            ? 1
            : Math.min(requestedPage, totalPages);
        const start = (page - 1) *
            limit;
        return {
            success: true,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasNextPage: page <
                    totalPages,
                hasPreviousPage: page >
                    1,
            },
            messages: records.slice(start, start +
                limit),
        };
    }
};
AdminContactMessagesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminContactMessagesService);
export { AdminContactMessagesService };
//# sourceMappingURL=admin-contact-messages.service.js.map