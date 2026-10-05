var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var FirebasePushService_1;
import { Injectable, Logger, } from '@nestjs/common';
import { ConfigService, } from '@nestjs/config';
import { applicationDefault, getApps, initializeApp, } from 'firebase-admin/app';
import { getMessaging, } from 'firebase-admin/messaging';
import { PrismaService, } from '../prisma/prisma.service.js';
let FirebasePushService = FirebasePushService_1 = class FirebasePushService {
    config;
    prisma;
    logger = new Logger(FirebasePushService_1.name);
    enabled;
    projectId;
    messaging = null;
    constructor(config, prisma) {
        this.config = config;
        this.prisma = prisma;
        this.enabled =
            this.config.get('FIREBASE_PUSH_ENABLED', false);
        this.projectId =
            this.config.get('FIREBASE_PROJECT_ID', '');
    }
    onModuleInit() {
        if (!this.enabled) {
            this.logger.log('Firebase push notifications are disabled.');
            return;
        }
        const appName = 'perfumia-push';
        let app = getApps().find((candidate) => candidate.name === appName);
        if (!app) {
            app =
                initializeApp({
                    credential: applicationDefault(),
                    projectId: this.projectId,
                }, appName);
        }
        this.messaging =
            getMessaging(app);
        this.logger.log(`Firebase push notifications enabled for project ${this.projectId}.`);
    }
    async sendToUser(payload) {
        if (!this.enabled ||
            !this.messaging) {
            return {
                enabled: false,
                attempted: 0,
                succeeded: 0,
                failed: 0,
            };
        }
        const settings = await this.prisma.db.orm.public.UserSettings.first({
            userId: payload.userId,
        });
        if (settings &&
            !settings.pushNotifications) {
            return {
                enabled: true,
                skipped: 'PUSH_DISABLED_BY_USER',
                attempted: 0,
                succeeded: 0,
                failed: 0,
            };
        }
        const devices = await this.prisma.db.orm.public.PushDevice
            .where({
            userId: payload.userId,
            active: true,
        })
            .all();
        const fids = Array.from(new Set(devices
            .map((device) => device.firebaseInstallationId)
            .filter(Boolean)));
        if (fids.length === 0) {
            return {
                enabled: true,
                attempted: 0,
                succeeded: 0,
                failed: 0,
            };
        }
        const data = Object.fromEntries(Object.entries(payload.data ?? {})
            .filter((entry) => entry[1] !== null &&
            entry[1] !== undefined)
            .map(([key, value]) => [
            key,
            String(value),
        ]));
        let succeeded = 0;
        let failed = 0;
        for (let offset = 0; offset < fids.length; offset += 500) {
            const batch = fids.slice(offset, offset + 500);
            const message = {
                tokens: batch,
                notification: {
                    title: payload.title,
                    body: payload.body,
                },
                data,
                android: {
                    priority: 'high',
                },
                apns: {
                    payload: {
                        aps: {
                            sound: 'default',
                        },
                    },
                },
            };
            try {
                const response = await this.messaging
                    .sendEachForMulticast(message);
                succeeded +=
                    response.successCount;
                failed +=
                    response.failureCount;
                if (response.failureCount > 0) {
                    this.logger.warn(`Firebase push batch completed with ${response.failureCount} failed destination(s).`);
                }
            }
            catch (error) {
                failed +=
                    batch.length;
                this.logger.error('Firebase push delivery failed.', error instanceof Error
                    ? error.stack
                    : String(error));
            }
        }
        return {
            enabled: true,
            attempted: fids.length,
            succeeded,
            failed,
        };
    }
};
FirebasePushService = FirebasePushService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService,
        PrismaService])
], FirebasePushService);
export { FirebasePushService };
//# sourceMappingURL=firebase-push.service.js.map