var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsIn, IsInt, IsOptional, IsString, Max, Min, } from 'class-validator';
import { Type, } from 'class-transformer';
export class AdminPerfumesQueryDto {
    search;
    brand;
    fragranceFamily;
    intensity;
    longevity;
    status = 'all';
    page = 1;
    limit = 20;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "search", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "brand", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "fragranceFamily", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'LIGHT',
        'MEDIUM',
        'STRONG',
    ]),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "intensity", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'SHORT',
        'MODERATE',
        'LONG',
    ]),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "longevity", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'active',
        'inactive',
        'all',
    ]),
    __metadata("design:type", String)
], AdminPerfumesQueryDto.prototype, "status", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Object)
], AdminPerfumesQueryDto.prototype, "page", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(100),
    __metadata("design:type", Object)
], AdminPerfumesQueryDto.prototype, "limit", void 0);
//# sourceMappingURL=admin-perfumes-query.dto.js.map