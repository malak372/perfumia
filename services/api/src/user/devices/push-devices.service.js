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
import { Injectable, NotFoundException, } from '@nestjs/common';
import { FirebasePushService, } from '../../firebase/firebase-push.service.js';
import { PrismaService, } from '../../prisma/prisma.service.js';
let PushDevicesService = class PushDevicesService {
    prisma;
    firebasePush;
    constructor(prisma, firebasePush) {
        this.prisma = prisma;
        this.firebasePush = firebasePush;
    }
    async list(userId) {
        return this.prisma.db.orm.public.PushDevice
            .where({
            userId,
        })
            .orderBy((device) => device.createdAt.desc())
            .all();
    }
    async register(userId, dto) {
        const fid = dto.firebaseInstallationId.trim();
        const now = Temporal.Now.instant();
        const existing = await this.prisma.db.orm.public.PushDevice.first({
            firebaseInstallationId: fid,
        });
        if (existing) {
            return this.prisma.db.orm.public.PushDevice
                .where({
                id: existing.id,
            })
                .update({
                userId,
                platform: dto.platform,
                firebaseAppId: dto.firebaseAppId ??
                    existing.firebaseAppId ??
                    null,
                active: true,
                lastSeenAt: now,
            });
        }
        return this.prisma.db.orm.public.PushDevice.create({
            userId,
            firebaseInstallationId: fid,
            firebaseAppId: dto.firebaseAppId ??
                null,
            platform: dto.platform,
            active: true,
            lastSeenAt: now,
        });
    }
    async deactivate(userId, dto) {
        const device = await this.prisma.db.orm.public.PushDevice.first({
            userId,
            firebaseInstallationId: dto.firebaseInstallationId.trim(),
        });
        if (!device) {
            throw new NotFoundException('Push device not found');
        }
        await this.prisma.db.orm.public.PushDevice
            .where({
            id: device.id,
            userId,
        })
            .update({
            active: false,
            lastSeenAt: Temporal.Now.instant(),
        });
        return {
            success: true,
        };
    }
    async sendTest(userId) {
        return this.firebasePush.sendToUser({
            userId,
            title: 'PERFUMIA',
            body: 'Firebase push notifications are connected successfully.',
            data: {
                type: 'SYSTEM',
                source: 'push-test',
            },
        });
    }
};
PushDevicesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        FirebasePushService])
], PushDevicesService);
export { PushDevicesService };
//# sourceMappingURL=push-devices.service.js.map