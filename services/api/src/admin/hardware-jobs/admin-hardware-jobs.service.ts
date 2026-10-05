/**
 * @file admin-hardware-jobs.service.ts
 * @description
 * Provides administrative monitoring and safe recovery
 * logic for PERFUMIA hardware jobs.
 *
 * Normal hardware progression is controlled by the
 * hardware integration layer, not manually by Admin.
 *
 * @author Eman
 */

import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    AdminHardwareJobsQueryDto,
} from './dto/admin-hardware-jobs-query.dto.js';

import {
    AdminHardwareJobEventsQueryDto,
} from './dto/admin-hardware-job-events-query.dto.js';

@Injectable()
export class AdminHardwareJobsService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Retrieves hardware jobs with administrative
     * filtering and pagination.
     */
    async findAll(
        query: AdminHardwareJobsQueryDto,
    ) {
        const [
            jobs,
            orders,
            bins,
            perfumes,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.HardwareJob.all(),

                this.prisma.db.orm.public.Order.all(),

                this.prisma.db.orm.public.Bin.all(),

                this.prisma.db.orm.public.Perfume.all(),
            ]);

        const orderMap =
            new Map(
                orders.map(
                    (order) => [
                        order.id,
                        order,
                    ],
                ),
            );

        const binMap =
            new Map(
                bins.map(
                    (bin) => [
                        bin.id,
                        bin,
                    ],
                ),
            );

        const perfumeMap =
            new Map(
                perfumes.map(
                    (perfume) => [
                        perfume.id,
                        perfume,
                    ],
                ),
            );

        let results =
            jobs.map(
                (job) => {
                    const order =
                        orderMap.get(
                            job.orderId,
                        ) ?? null;

                    const targetBin =
                        binMap.get(
                            job.targetBinId,
                        ) ?? null;

                    const perfume =
                        order
                            ? perfumeMap.get(
                                order.selectedPerfumeId,
                            ) ?? null
                            : null;

                    return {
                        ...job,
                        order,
                        targetBin,
                        perfume,
                    };
                },
            );

        if (query.status) {
            results =
                results.filter(
                    (job) =>
                        job.status ===
                        query.status,
                );
        }

        if (query.orderId) {
            results =
                results.filter(
                    (job) =>
                        job.orderId ===
                        query.orderId,
                );
        }

        if (query.targetBinId) {
            results =
                results.filter(
                    (job) =>
                        job.targetBinId ===
                        query.targetBinId,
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
                        (job) =>
                            job.id
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||

                            job.errorCode
                                ?.toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.errorMessage
                                ?.toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.order
                                ?.orderNumber
                                .toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.targetBin
                                ?.code
                                .toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.targetBin
                                ?.markerValue
                                .toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.perfume
                                ?.name
                                .toLowerCase()
                                .includes(
                                    search,
                                ) === true ||

                            job.perfume
                                ?.sku
                                .toLowerCase()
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
            'jobs',
        );
    }

    /**
     * Retrieves complete information for
     * one hardware job.
     */
    async findOne(
        id: string,
    ) {
        const job =
            await this.ensureExists(
                id,
            );

        const [
            order,
            targetBin,
            events,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.Order.first({
                    id:
                        job.orderId,
                }),

                this.prisma.db.orm.public.Bin.first({
                    id:
                        job.targetBinId,
                }),

                this.prisma.db.orm.public.HardwareJobEvent
                    .where({
                        jobId:
                            job.id,
                    })
                    .all(),
            ]);

        const [
            perfume,
            user,
        ] =
            await Promise.all([
                order
                    ? this.prisma.db.orm.public.Perfume.first({
                        id:
                            order.selectedPerfumeId,
                    })
                    : Promise.resolve(
                        null,
                    ),

                order?.userId
                    ? this.prisma.db.orm.public.User.first({
                        id:
                            order.userId,
                    })
                    : Promise.resolve(
                        null,
                    ),
            ]);

        events.sort(
            (a, b) =>
                this.toTimestamp(
                    a.createdAt,
                ) -
                this.toTimestamp(
                    b.createdAt,
                ),
        );

        return {
            success: true,

            job,

            order,

            customer:
                this.sanitizeUser(
                    user,
                ),

            targetBin,

            selectedPerfume:
                perfume,

            events,
        };
    }

    /**
     * Retrieves hardware event history.
     */
    async findEvents(
        query: AdminHardwareJobEventsQueryDto,
    ) {
        let events =
            await this.prisma.db.orm.public.HardwareJobEvent.all();

        if (query.jobId) {
            events =
                events.filter(
                    (event) =>
                        event.jobId ===
                        query.jobId,
                );
        }

        if (query.status) {
            events =
                events.filter(
                    (event) =>
                        event.status ===
                        query.status,
                );
        }

        events.sort(
            (a, b) =>
                this.toTimestamp(
                    b.createdAt,
                ) -
                this.toTimestamp(
                    a.createdAt,
                ),
        );

        return this.paginate(
            events,
            query.page,
            query.limit,
            'events',
        );
    }

    /**
     * Requeues a failed job.
     *
     * Only ERROR jobs can be retried.
     * This prevents duplicate execution of active
     * or already completed hardware jobs.
     */
    async retry(
        id: string,
    ) {
        const job =
            await this.ensureExists(
                id,
            );

        if (
            job.status !==
            'ERROR'
        ) {
            throw new ConflictException(
                'Only hardware jobs in ERROR status can be retried',
            );
        }

        const order =
            await this.prisma.db.orm.public.Order.first({
                id:
                    job.orderId,
            });

        if (!order) {
            throw new ConflictException(
                'Hardware job is not linked to a valid order',
            );
        }

        if (
            order.status ===
            'COMPLETED' ||
            order.status ===
            'CANCELLED'
        ) {
            throw new ConflictException(
                'Hardware job cannot be retried for a completed or cancelled order',
            );
        }

        const bin =
            await this.prisma.db.orm.public.Bin.first({
                id:
                    job.targetBinId,
            });

        if (!bin) {
            throw new ConflictException(
                'Target bin no longer exists',
            );
        }

        if (
            bin.perfumeId !==
            order.selectedPerfumeId
        ) {
            throw new ConflictException(
                'Target bin no longer contains the perfume selected by the order',
            );
        }

        if (
            bin.quantity <=
            0
        ) {
            throw new ConflictException(
                'Target bin has no physical stock available',
            );
        }

        const updated =
            await this.prisma.db.orm.public.HardwareJob
                .where({
                    id,
                })
                .update({
                    status:
                        'WAITING',

                    retryCount:
                        job.retryCount +
                        1,

                    errorCode:
                        null,

                    errorMessage:
                        null,

                    startedAt:
                        null,

                    completedAt:
                        null,
                });

        if (!updated) {
            throw new NotFoundException(
                'Hardware job not found',
            );
        }

        await this.prisma.db.orm.public.HardwareJobEvent.create({
            jobId:
                id,

            status:
                'WAITING',

            message:
                'Hardware job requeued by administrator',

            details:
                null,
        });

        return {
            success: true,
            job: updated,
        };
    }

    /**
     * Cancels a hardware job only while it is
     * still safe to stop physical execution.
     */
    async cancel(
        id: string,
    ) {
        const job =
            await this.ensureExists(
                id,
            );

        const cancellableStatuses = [
            'WAITING',
            'VERIFYING',
            'ERROR',
        ];

        if (
            !cancellableStatuses.includes(
                job.status,
            )
        ) {
            throw new ConflictException(
                `Hardware job cannot be cancelled while in ${job.status} status`,
            );
        }

        const updated =
            await this.prisma.db.orm.public.HardwareJob
                .where({
                    id,
                })
                .update({
                    status:
                        'CANCELLED',

                    completedAt:
                        null,
                });

        if (!updated) {
            throw new NotFoundException(
                'Hardware job not found',
            );
        }

        await this.prisma.db.orm.public.HardwareJobEvent.create({
            jobId:
                id,

            status:
                'CANCELLED',

            message:
                'Hardware job cancelled by administrator',

            details:
                null,
        });

        return {
            success: true,
            job: updated,
        };
    }

    /**
     * Ensures a hardware job exists.
     */
    private async ensureExists(
        id: string,
    ) {
        const job =
            await this.prisma.db.orm.public.HardwareJob.first({
                id,
            });

        if (!job) {
            throw new NotFoundException(
                'Hardware job not found',
            );
        }

        return job;
    }

    /**
     * Removes account security information
     * before returning user data.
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
     * Converts date-like ORM values to timestamps.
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
     * Creates a consistent paginated response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
        key: 'jobs' | 'events',
    ) {
        const total =
            records.length;

        const totalPages =
            total ===
                0
                ? 0
                : Math.ceil(
                    total /
                    limit,
                );

        const page =
            totalPages ===
                0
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

            [key]:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }
}