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
export class AdminBinsQueryDto {
    search;
    markerType;
    assignment = 'all';
    stock = 'all';
    row;
    column;
    page = 1;
    limit = 20;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], AdminBinsQueryDto.prototype, "search", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'ARUCO',
        'QR',
    ]),
    __metadata("design:type", String)
], AdminBinsQueryDto.prototype, "markerType", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'assigned',
        'unassigned',
        'all',
    ]),
    __metadata("design:type", String)
], AdminBinsQueryDto.prototype, "assignment", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'available',
        'full',
        'empty',
        'all',
    ]),
    __metadata("design:type", String)
], AdminBinsQueryDto.prototype, "stock", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], AdminBinsQueryDto.prototype, "row", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], AdminBinsQueryDto.prototype, "column", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], AdminBinsQueryDto.prototype, "page", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(100),
    __metadata("design:type", Number)
], AdminBinsQueryDto.prototype, "limit", void 0);
//# sourceMappingURL=admin-bins-query.dto.js.map