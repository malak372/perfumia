var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, } from 'class-validator';
export class CreateOrderDto {
    preferenceId;
    recommendationRunId;
    selectedPerfumeId;
    source;
    contactEmail;
    contactPhone;
    giftMessageType;
    messageText;
}
__decorate([
    IsUUID(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "preferenceId", void 0);
__decorate([
    IsUUID(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "recommendationRunId", void 0);
__decorate([
    IsUUID(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "selectedPerfumeId", void 0);
__decorate([
    IsIn([
        'WEB',
        'MOBILE',
        'KIOSK',
    ]),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "source", void 0);
__decorate([
    IsOptional(),
    IsEmail(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "contactEmail", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(30),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "contactPhone", void 0);
__decorate([
    IsOptional(),
    IsIn([
        'NONE',
        'TEXT',
        'VOICE',
    ]),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "giftMessageType", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(1000),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "messageText", void 0);
//# sourceMappingURL=create-order.dto.js.map