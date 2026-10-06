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
export class AdminPaymentsQueryDto {
    search;
    provider;
    status;
    customerType = 'all';
    userId;
    orderId;
    currency;
    page = 1;
    limit = 20;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "search", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'STRIPE',
    ]),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "provider", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'PENDING',
        'PROCESSING',
        'PAID',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
        'PARTIALLY_REFUNDED',
    ]),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "status", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'registered',
        'guest',
        'all',
    ]),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "customerType", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "userId", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "orderId", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminPaymentsQueryDto.prototype, "currency", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], AdminPaymentsQueryDto.prototype, "page", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(100),
    __metadata("design:type", Number)
], AdminPaymentsQueryDto.prototype, "limit", void 0);
//# sourceMappingURL=admin-payments-query.dto.js.map