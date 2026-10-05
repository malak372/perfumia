var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Transform, Type, } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, } from 'class-validator';
function trimStringArray(value) {
    if (!Array.isArray(value)) {
        return value;
    }
    return value
        .map((item) => typeof item === 'string'
        ? item.trim()
        : item)
        .filter((item) => item !== '');
}
export class CreateRecommendationDto {
    recipientName;
    age;
    recipientGender;
    interests;
    budget;
    description;
    preferredNotes;
    fragrancePreferences;
    intensity;
    longevity;
    fragranceStyle;
}
__decorate([
    Transform(({ value }) => typeof value === 'string'
        ? value.trim()
        : value),
    IsString(),
    MinLength(1),
    MaxLength(80),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "recipientName", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(120),
    __metadata("design:type", Number)
], CreateRecommendationDto.prototype, "age", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'FEMALE',
        'MALE',
        'OTHER',
        'PREFER_NOT_TO_SAY',
    ]),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "recipientGender", void 0);
__decorate([
    IsOptional(),
    Transform(({ value }) => trimStringArray(value)),
    IsArray(),
    ArrayMaxSize(20),
    IsString({ each: true }),
    MaxLength(80, { each: true }),
    __metadata("design:type", Array)
], CreateRecommendationDto.prototype, "interests", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(1),
    __metadata("design:type", Number)
], CreateRecommendationDto.prototype, "budget", void 0);
__decorate([
    IsOptional(),
    Transform(({ value }) => typeof value === 'string'
        ? value.trim()
        : value),
    IsString(),
    MaxLength(500),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "description", void 0);
__decorate([
    IsOptional(),
    Transform(({ value }) => trimStringArray(value)),
    IsArray(),
    ArrayMaxSize(20),
    IsString({ each: true }),
    MaxLength(80, { each: true }),
    __metadata("design:type", Array)
], CreateRecommendationDto.prototype, "preferredNotes", void 0);
__decorate([
    IsOptional(),
    Transform(({ value }) => trimStringArray(value)),
    IsArray(),
    ArrayMaxSize(20),
    IsString({ each: true }),
    MaxLength(80, { each: true }),
    __metadata("design:type", Array)
], CreateRecommendationDto.prototype, "fragrancePreferences", void 0);
__decorate([
    IsOptional(),
    IsIn(['LIGHT', 'MEDIUM', 'STRONG']),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "intensity", void 0);
__decorate([
    IsOptional(),
    IsIn(['SHORT', 'MODERATE', 'LONG']),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "longevity", void 0);
__decorate([
    IsOptional(),
    Transform(({ value }) => typeof value === 'string'
        ? value.trim()
        : value),
    IsString(),
    MaxLength(80),
    __metadata("design:type", String)
], CreateRecommendationDto.prototype, "fragranceStyle", void 0);
//# sourceMappingURL=create-recommendation.dto.js.map