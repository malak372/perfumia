var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Temporal } from 'temporal-polyfill';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, } from '@nestjs/common';
import { ConfigService, } from '@nestjs/config';
import { randomBytes, } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
const MAX_VOICE_BYTES = 10 * 1024 * 1024;
const SUPPORTED_VOICE_MIME_TYPES = new Set([
    'audio/webm',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let PersonalizationService = class PersonalizationService {
    prisma;
    config;
    storage;
    guestAccess;
    constructor(prisma, config, storage, guestAccess) {
        this.prisma = prisma;
        this.config = config;
        this.storage = storage;
        this.guestAccess = guestAccess;
    }
    async createForOrderInTransaction(tx, input) {
        const cleanText = input.messageText?.trim() || null;
        if (input.type === 'TEXT' &&
            !cleanText) {
            throw new BadRequestException('messageText is required when giftMessageType is TEXT');
        }
        if (input.type !== 'TEXT' &&
            cleanText) {
            throw new BadRequestException('messageText is only allowed when giftMessageType is TEXT');
        }
        const existing = await tx.orm.public.GiftMessage.first({
            orderId: input.orderId,
        });
        if (existing) {
            return tx.orm.public.GiftMessage
                .where({
                id: existing.id,
            })
                .update({
                type: input.type,
                messageText: cleanText,
            });
        }
        return tx.orm.public.GiftMessage.create({
            orderId: input.orderId,
            type: input.type,
            messageText: cleanText,
            audioStoragePath: null,
            qrToken: null,
            qrUrl: null,
            qrAssociatedAt: null,
        });
    }
    async uploadVoiceForOrder(user, orderId, guestToken, file) {
        const order = await this.prisma.db.orm.public.Order
            .include('giftMessage')
            .where({
            id: orderId,
        })
            .first();
        if (!order) {
            throw new NotFoundException('Order not found');
        }
        if (order.userId) {
            if (!user ||
                user.id !== order.userId) {
                throw new ForbiddenException('Order does not belong to this user');
            }
        }
        else {
            await this.guestAccess.assertPreferenceToken(order.preferenceId, guestToken);
        }
        if (!order.giftMessage) {
            throw new NotFoundException('Gift personalization not found');
        }
        if (order.giftMessage.type !==
            'VOICE') {
            throw new BadRequestException('This order is not configured for a voice message');
        }
        if ([
            'PROCESSING',
            'COMPLETED',
            'FAILED',
            'CANCELLED',
        ].includes(order.status)) {
            throw new BadRequestException('Voice message can no longer be changed for this order');
        }
        if (!file?.buffer ||
            !file.mimetype) {
            throw new BadRequestException('Voice file is required');
        }
        if (file.buffer.byteLength >
            MAX_VOICE_BYTES) {
            throw new BadRequestException('Voice message must be 10 MB or smaller');
        }
        if (!SUPPORTED_VOICE_MIME_TYPES.has(file.mimetype)) {
            throw new BadRequestException('Unsupported voice-message format');
        }
        const bucket = this.config.get('GIFT_VOICE_BUCKET', 'gift-voice-messages');
        const extension = this.voiceExtension(file.originalname, file.mimetype);
        const storagePath = `${order.orderNumber}/${Date.now()}-${randomBytes(8)
            .toString('hex')}${extension}`;
        await this.storage.uploadFile({
            bucket,
            path: storagePath,
            buffer: file.buffer,
            contentType: file.mimetype,
            upsert: false,
        });
        const previousPath = order.giftMessage.audioStoragePath;
        let updated;
        try {
            updated =
                await this.prisma.db.orm.public.GiftMessage
                    .where({
                    id: order.giftMessage.id,
                })
                    .update({
                    audioStoragePath: storagePath,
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
        if (previousPath &&
            previousPath !== storagePath) {
            try {
                await this.storage.removeFile(bucket, previousPath);
            }
            catch {
            }
        }
        return {
            orderId: order.id,
            type: updated.type,
            voiceReady: true,
            uploadedAt: Temporal.Now.instant(),
        };
    }
    async associateScannedQrInTransaction(tx, input) {
        const qrToken = this.extractQrToken(input.qrValue);
        const gift = await tx.orm.public.GiftMessage.first({
            orderId: input.orderId,
        });
        if (!gift) {
            throw new NotFoundException('Gift personalization not found');
        }
        const boxQr = await tx.orm.public.QrCode.first({
            token: qrToken,
        });
        if (!boxQr) {
            throw new BadRequestException('This QR was not generated by PERFUMIA');
        }
        if (gift.qrToken) {
            if (gift.qrToken !==
                qrToken) {
                throw new BadRequestException('A different box QR is already associated with this order');
            }
            if (boxQr.giftId &&
                boxQr.giftId !== gift.id) {
                throw new BadRequestException('This box QR is already associated with another order');
            }
            return {
                giftMessage: gift,
                qrToken,
                qrUrl: gift.qrUrl ??
                    this.buildGiftUrl(qrToken),
                idempotent: true,
            };
        }
        if (boxQr.giftId &&
            boxQr.giftId !== gift.id) {
            throw new BadRequestException('This box QR is already associated with another order');
        }
        const qrUrl = this.buildGiftUrl(qrToken);
        const associatedAt = Temporal.Now.instant();
        const updatedQr = await tx.orm.public.QrCode
            .where({
            id: boxQr.id,
            giftId: null,
        })
            .update({
            giftId: gift.id,
            assignedAt: associatedAt,
        });
        if (!updatedQr) {
            const currentQr = await tx.orm.public.QrCode.first({
                id: boxQr.id,
            });
            if (currentQr?.giftId !==
                gift.id) {
                throw new BadRequestException('This box QR was assigned concurrently');
            }
        }
        const updated = await tx.orm.public.GiftMessage
            .where({
            id: gift.id,
            qrToken: null,
        })
            .update({
            qrToken,
            qrUrl,
            qrAssociatedAt: associatedAt,
        });
        if (!updated) {
            throw new BadRequestException('Gift QR association changed concurrently');
        }
        return {
            giftMessage: updated,
            qrToken,
            qrUrl,
            idempotent: false,
        };
    }
    async getPublicGift(qrToken) {
        if (!UUID_PATTERN.test(qrToken)) {
            throw new NotFoundException('Gift not found');
        }
        const boxQr = await this.prisma.db.orm.public.QrCode.first({
            token: qrToken,
        });
        if (!boxQr?.giftId) {
            throw new NotFoundException('Gift not found');
        }
        const gift = await this.prisma.db.orm.public.GiftMessage
            .include('order')
            .where({
            id: boxQr.giftId,
        })
            .first();
        if (!gift) {
            throw new NotFoundException('Gift not found');
        }
        const preference = await this.prisma.db.orm.public.GiftPreference.first({
            id: gift.order.preferenceId,
        });
        let audioUrl = null;
        if (gift.audioStoragePath) {
            const bucket = this.config.get('GIFT_VOICE_BUCKET', 'gift-voice-messages');
            const signed = await this.storage.createSignedUrl(bucket, gift.audioStoragePath, 3600);
            audioUrl =
                signed.signedUrl ?? null;
        }
        return {
            recipientName: preference?.recipientName ?? null,
            type: gift.type,
            messageText: gift.messageText,
            audioUrl,
            brand: 'PERFUMIA',
        };
    }
    extractQrToken(qrValue) {
        const value = qrValue.trim();
        if (UUID_PATTERN.test(value)) {
            return value.toLowerCase();
        }
        let scannedUrl;
        let configuredUrl;
        try {
            scannedUrl =
                new URL(value);
            configuredUrl =
                new URL(this.publicGiftBaseUrl());
        }
        catch {
            throw new BadRequestException('Scanned QR is not a valid PERFUMIA gift QR');
        }
        if (scannedUrl.origin !==
            configuredUrl.origin) {
            throw new BadRequestException('Scanned QR does not belong to PERFUMIA');
        }
        const basePath = configuredUrl.pathname
            .replace(/\/+$/, '');
        const scannedPath = scannedUrl.pathname
            .replace(/\/+$/, '');
        if (!scannedPath.startsWith(`${basePath}/`)) {
            throw new BadRequestException('Scanned QR does not match the configured gift URL');
        }
        const token = decodeURIComponent(scannedPath.slice(basePath.length + 1))
            .split('/')[0]
            ?.trim();
        if (!token ||
            !UUID_PATTERN.test(token)) {
            throw new BadRequestException('Scanned QR does not contain a valid gift token');
        }
        return token.toLowerCase();
    }
    buildGiftUrl(qrToken) {
        return `${this.publicGiftBaseUrl()}/${encodeURIComponent(qrToken)}`;
    }
    publicGiftBaseUrl() {
        const configured = this.config.get('GIFT_PUBLIC_BASE_URL', 'http://localhost:5173/q');
        return configured.replace(/\/+$/, '');
    }
    voiceExtension(fileName, mimeType) {
        const fromName = fileName
            ?.match(/(\.[A-Za-z0-9]{1,8})$/)?.[1]
            ?.toLowerCase();
        if (fromName &&
            /^[.][a-z0-9]{1,8}$/.test(fromName)) {
            return fromName;
        }
        const fallback = {
            'audio/webm': '.webm',
            'audio/mpeg': '.mp3',
            'audio/mp4': '.m4a',
            'audio/wav': '.wav',
            'audio/x-wav': '.wav',
            'audio/ogg': '.ogg',
        };
        return (fallback[mimeType] ??
            '.bin');
    }
};
PersonalizationService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        ConfigService,
        StorageService,
        GuestAccessService])
], PersonalizationService);
export { PersonalizationService };
//# sourceMappingURL=personalization.service.js.map