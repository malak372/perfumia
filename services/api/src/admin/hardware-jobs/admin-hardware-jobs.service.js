var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService, } from '../../prisma/prisma.service.js';
let AdminHardwareJobsService = class AdminHardwareJobsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const [jobs, orders, bins, perfumes,] = await Promise.all([
            this.prisma.db.orm.public.HardwareJob.all(),
            this.prisma.db.orm.public.Order.all(),
            this.prisma.db.orm.public.Bin.all(),
            this.prisma.db.orm.public.Perfume.all(),
        ]);
        const orderMap = new Map(orders.map((order) => [
            order.id,
            order,
        ]));
        const binMap = new Map(bins.map((bin) => [
            bin.id,
            bin,
        ]));
        const perfumeMap = new Map(perfumes.map((perfume) => [
            perfume.id,
            perfume,
        ]));
        let results = jobs.map((job) => {
            const order = orderMap.get(job.orderId) ?? null;
            const targetBin = binMap.get(job.targetBinId) ?? null;
            const perfume = order
                ? perfumeMap.get(order.selectedPerfumeId) ?? null
                : null;
            return {
                ...job,
                order,
                targetBin,
                perfume,
            };
        });
        if (query.status) {
            results =
                results.filter((job) => job.status ===
                    query.status);
        }
        if (query.orderId) {
            results =
                results.filter((job) => job.orderId ===
                    query.orderId);
        }
        if (query.targetBinId) {
            results =
                results.filter((job) => job.targetBinId ===
                    query.targetBinId);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                results =
                    results.filter((job) => job.id
                        .toLowerCase()
                        .includes(search) ||
                        job.errorCode
                            ?.toLowerCase()
                            .includes(search) === true ||
                        job.errorMessage
                            ?.toLowerCase()
                            .includes(search) === true ||
                        job.order
                            ?.orderNumber
                            .toLowerCase()
                            .includes(search) === true ||
                        job.targetBin
                            ?.code
                            .toLowerCase()
                            .includes(search) === true ||
                        job.targetBin
                            ?.markerValue
                            .toLowerCase()
                            .includes(search) === true ||
                        job.perfume
                            ?.name
                            .toLowerCase()
                            .includes(search) === true ||
                        job.perfume
                            ?.sku
                            .toLowerCase()
                            .includes(search) === true);
            }
        }
        results.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return this.paginate(results, query.page, query.limit, 'jobs');
    }
    async findOne(id) {
        const job = await this.ensureExists(id);
        const [order, targetBin, events,] = await Promise.all([
            this.prisma.db.orm.public.Order.first({
                id: job.orderId,
            }),
            this.prisma.db.orm.public.Bin.first({
                id: job.targetBinId,
            }),
            this.prisma.db.orm.public.HardwareJobEvent
                .where({
                jobId: job.id,
            })
                .all(),
        ]);
        const [perfume, user,] = await Promise.all([
            order
                ? this.prisma.db.orm.public.Perfume.first({
                    id: order.selectedPerfumeId,
                })
                : Promise.resolve(null),
            order?.userId
                ? this.prisma.db.orm.public.User.first({
                    id: order.userId,
                })
                : Promise.resolve(null),
        ]);
        events.sort((a, b) => this.toTimestamp(a.createdAt) -
            this.toTimestamp(b.createdAt));
        return {
            success: true,
            job,
            order,
            customer: this.sanitizeUser(user),
            targetBin,
            selectedPerfume: perfume,
            events,
        };
    }
    async findEvents(query) {
        let events = await this.prisma.db.orm.public.HardwareJobEvent.all();
        if (query.jobId) {
            events =
                events.filter((event) => event.jobId ===
                    query.jobId);
        }
        if (query.status) {
            events =
                events.filter((event) => event.status ===
                    query.status);
        }
        events.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return this.paginate(events, query.page, query.limit, 'events');
    }
    async retry(id) {
        const job = await this.ensureExists(id);
        if (job.status !==
            'ERROR') {
            throw new ConflictException('Only hardware jobs in ERROR status can be retried');
        }
        const order = await this.prisma.db.orm.public.Order.first({
            id: job.orderId,
        });
        if (!order) {
            throw new ConflictException('Hardware job is not linked to a valid order');
        }
        if (order.status ===
            'COMPLETED' ||
            order.status ===
                'CANCELLED') {
            throw new ConflictException('Hardware job cannot be retried for a completed or cancelled order');
        }
        const bin = await this.prisma.db.orm.public.Bin.first({
            id: job.targetBinId,
        });
        if (!bin) {
            throw new ConflictException('Target bin no longer exists');
        }
        if (bin.perfumeId !==
            order.selectedPerfumeId) {
            throw new ConflictException('Target bin no longer contains the perfume selected by the order');
        }
        if (bin.quantity <=
            0) {
            throw new ConflictException('Target bin has no physical stock available');
        }
        const updated = await this.prisma.db.orm.public.HardwareJob
            .where({
            id,
        })
            .update({
            status: 'WAITING',
            retryCount: job.retryCount +
                1,
            errorCode: null,
            errorMessage: null,
            startedAt: null,
            completedAt: null,
        });
        if (!updated) {
            throw new NotFoundException('Hardware job not found');
        }
        await this.prisma.db.orm.public.HardwareJobEvent.create({
            jobId: id,
            status: 'WAITING',
            message: 'Hardware job requeued by administrator',
            details: null,
        });
        return {
            success: true,
            job: updated,
        };
    }
    async cancel(id) {
        const job = await this.ensureExists(id);
        const cancellableStatuses = [
            'WAITING',
            'VERIFYING',
            'ERROR',
        ];
        if (!cancellableStatuses.includes(job.status)) {
            throw new ConflictException(`Hardware job cannot be cancelled while in ${job.status} status`);
        }
        const updated = await this.prisma.db.orm.public.HardwareJob
            .where({
            id,
        })
            .update({
            status: 'CANCELLED',
            completedAt: null,
        });
        if (!updated) {
            throw new NotFoundException('Hardware job not found');
        }
        await this.prisma.db.orm.public.HardwareJobEvent.create({
            jobId: id,
            status: 'CANCELLED',
            message: 'Hardware job cancelled by administrator',
            details: null,
        });
        return {
            success: true,
            job: updated,
        };
    }
    async ensureExists(id) {
        const job = await this.prisma.db.orm.public.HardwareJob.first({
            id,
        });
        if (!job) {
            throw new NotFoundException('Hardware job not found');
        }
        return job;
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
    paginate(records, requestedPage, limit, key) {
        const total = records.length;
        const totalPages = total ===
            0
            ? 0
            : Math.ceil(total /
                limit);
        const page = totalPages ===
            0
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
            [key]: records.slice(start, start +
                limit),
        };
    }
};
AdminHardwareJobsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminHardwareJobsService);
export { AdminHardwareJobsService };
//# sourceMappingURL=admin-hardware-jobs.service.js.map