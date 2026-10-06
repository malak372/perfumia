var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength, Min, } from 'class-validator';
import { Type, } from 'class-transformer';
export class UpdateAdminAiModelDto {
    name;
    provider;
    modelIdentifier;
    purpose;
    enabled;
    priority;
    configuration;
}
__decorate([
    IsOptional(),
    IsString(),
    IsNotEmpty(),
    MaxLength(150),
    __metadata("design:type", String)
], UpdateAdminAiModelDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'OPENAI',
        'GOOGLE',
        'ANTHROPIC',
        'OTHER',
    ]),
    __metadata("design:type", String)
], UpdateAdminAiModelDto.prototype, "provider", void 0);
__decorate([
    IsOptional(),
    IsString(),
    IsNotEmpty(),
    MaxLength(200),
    __metadata("design:type", String)
], UpdateAdminAiModelDto.prototype, "modelIdentifier", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'PERFUME_RECOMMENDATION',
        'TEXT_GENERATION',
        'OTHER',
    ]),
    __metadata("design:type", String)
], UpdateAdminAiModelDto.prototype, "purpose", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateAdminAiModelDto.prototype, "enabled", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], UpdateAdminAiModelDto.prototype, "priority", void 0);
__decorate([
    IsOptional(),
    IsObject(),
    __metadata("design:type", Object)
], UpdateAdminAiModelDto.prototype, "configuration", void 0);
//# sourceMappingURL=update-admin-ai-model.dto.js.map