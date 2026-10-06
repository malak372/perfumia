var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min, } from 'class-validator';
import { Type, } from 'class-transformer';
export class UpdateAdminPerfumeDto {
    sku;
    name;
    brand;
    price;
    fragranceFamily;
    notes;
    tags;
    intensity;
    longevity;
    description;
    imageStoragePath;
    active;
}
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(80),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "sku", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(150),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(150),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "brand", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber({
        maxDecimalPlaces: 2,
    }),
    Min(0),
    __metadata("design:type", Number)
], UpdateAdminPerfumeDto.prototype, "price", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(100),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "fragranceFamily", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(30),
    IsString({
        each: true,
    }),
    __metadata("design:type", Array)
], UpdateAdminPerfumeDto.prototype, "notes", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(30),
    IsString({
        each: true,
    }),
    __metadata("design:type", Array)
], UpdateAdminPerfumeDto.prototype, "tags", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'LIGHT',
        'MEDIUM',
        'STRONG',
    ]),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "intensity", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'SHORT',
        'MODERATE',
        'LONG',
    ]),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "longevity", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(5000),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "description", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(500),
    __metadata("design:type", String)
], UpdateAdminPerfumeDto.prototype, "imageStoragePath", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateAdminPerfumeDto.prototype, "active", void 0);
//# sourceMappingURL=update-admin-perfume.dto.js.map