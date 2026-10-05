var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, Injectable, NotFoundException, } from '@nestjs/common';
import { ConfigService, } from '@nestjs/config';
import { randomBytes, } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MIME_TO_TYPE = new Map([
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
let SupportService = class SupportService {
    prisma;
    storage;
    config;
    constructor(prisma, storage, config) {
        this.prisma = prisma;
        this.storage = storage;
        this.config = config;
    }
    async create(user, dto) {
        if (dto.orderId) {
            const order = await this.prisma.db.orm.public.Order.first({
                id: dto.orderId,
                userId: user.id,
            });
            if (!order) {
                throw new NotFoundException('Order not found');
            }
        }
        if (dto.paymentId) {
            const payment = await this.prisma.db.orm.public.Payment.first({
                id: dto.paymentId,
                userId: user.id,
            });
            if (!payment) {
                throw new NotFoundException('Payment not found');
            }
        }
        return this.prisma.db.orm.public.SupportTicket.create({
            ticketNumber: `TKT-${Date.now()}-${randomBytes(2)
                .toString('hex')
                .toUpperCase()}`,
            userId: user.id,
            requesterName: user.name ?? null,
            requesterEmail: user.email,
            orderId: dto.orderId ?? null,
            paymentId: dto.paymentId ?? null,
            category: dto.category,
            subject: dto.subject,
            message: dto.message,
            status: 'OPEN',
        });
    }
    list(userId) {
        return this.prisma.db.orm.public.SupportTicket
            .where({
            userId,
        })
            .orderBy((ticket) => ticket.createdAt.desc())
            .all();
    }
    async get(userId, id) {
        const ticket = await this.prisma.db.orm.public.SupportTicket
            .include('attachments')
            .where({
            id,
            userId,
        })
            .first();
        if (!ticket) {
            throw new NotFoundException('Support ticket not found');
        }
        const attachments = await Promise.all((ticket.attachments ?? []).map(async (attachment) => ({
            id: attachment.id,
            type: attachment.type,
            fileName: attachment.fileName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            createdAt: attachment.createdAt,
            url: await this.signedAttachmentUrl(attachment.storagePath),
        })));
        return {
            ...ticket,
            attachments,
        };
    }
    async addAttachment(userId, ticketId, file) {
        const ticket = await this.prisma.db.orm.public.SupportTicket.first({
            id: ticketId,
            userId,
        });
        if (!ticket) {
            throw new NotFoundException('Support ticket not found');
        }
        if (ticket.status ===
            'CLOSED') {
            throw new BadRequestException('Attachments cannot be added to a closed ticket');
        }
        if (!file?.buffer ||
            !file.mimetype) {
            throw new BadRequestException('Attachment file is required');
        }
        if (file.buffer.byteLength >
            MAX_ATTACHMENT_BYTES) {
            throw new BadRequestException('Attachment must be 10 MB or smaller');
        }
        const type = MIME_TO_TYPE.get(file.mimetype);
        if (!type) {
            throw new BadRequestException('Unsupported attachment type');
        }
        const bucket = this.config.get('SUPPORT_ATTACHMENTS_BUCKET', 'support-attachments');
        const extension = this.safeExtension(file.originalname, file.mimetype);
        const storagePath = `${ticket.ticketNumber}/${Date.now()}-${randomBytes(8)
            .toString('hex')}${extension}`;
        await this.storage.uploadFile({
            bucket,
            path: storagePath,
            buffer: file.buffer,
            contentType: file.mimetype,
            upsert: false,
        });
        let attachment;
        try {
            attachment =
                await this.prisma.db.orm.public.SupportTicketAttachment.create({
                    ticketId: ticket.id,
                    type,
                    fileName: this.safeFileName(file.originalname),
                    mimeType: file.mimetype,
                    storagePath,
                    sizeBytes: file.buffer.byteLength,
                });
        }
        catch (error) {
            try {
                await this.storage.removeFile(bucket, storagePath);
            }
            catch {
            }
            throw error;
        }
        return {
            id: attachment.id,
            type: attachment.type,
            fileName: attachment.fileName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            createdAt: attachment.createdAt,
            url: await this.signedAttachmentUrl(attachment.storagePath),
        };
    }
    async signedAttachmentUrl(storagePath) {
        const bucket = this.config.get('SUPPORT_ATTACHMENTS_BUCKET', 'support-attachments');
        const result = await this.storage.createSignedUrl(bucket, storagePath, 3600);
        return result.signedUrl ?? null;
    }
    safeFileName(fileName) {
        if (!fileName) {
            return null;
        }
        return fileName
            .replace(/[^\p{L}\p{N}._ -]/gu, '_')
            .slice(0, 180);
    }
    safeExtension(fileName, mimeType) {
        const fromName = fileName
            ?.match(/(\.[A-Za-z0-9]{1,8})$/)?.[1]
            ?.toLowerCase();
        if (fromName &&
            /^[.][a-z0-9]{1,8}$/.test(fromName)) {
            return fromName;
        }
        const fallback = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp',
            'audio/webm': '.webm',
            'audio/mpeg': '.mp3',
            'audio/mp4': '.m4a',
            'audio/wav': '.wav',
            'audio/x-wav': '.wav',
            'application/pdf': '.pdf',
        };
        return (fallback[mimeType] ??
            '.bin');
    }
};
SupportService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        StorageService,
        ConfigService])
], SupportService);
export { SupportService };
//# sourceMappingURL=support.service.js.map