var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min, } from 'class-validator';
import { Type, } from 'class-transformer';
export class AdminOrdersQueryDto {
    search;
    status;
    source;
    customerType = 'all';
    userId;
    perfumeId;
    page = 1;
    limit = 20;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "search", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'CREATED',
        'PENDING_PAYMENT',
        'PAID',
        'QUEUED',
        'PROCESSING',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
    ]),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "status", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'WEB',
        'MOBILE',
        'KIOSK',
    ]),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "source", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'registered',
        'guest',
        'all',
    ]),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "customerType", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "userId", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "perfumeId", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], AdminOrdersQueryDto.prototype, "page", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(100),
    __metadata("design:type", Number)
], AdminOrdersQueryDto.prototype, "limit", void 0);
//# sourceMappingURL=admin-orders-query.dto.js.map