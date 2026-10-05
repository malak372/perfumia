var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
export class CreateTicketDto {
    orderId;
    paymentId;
    category;
    subject;
    message;
}
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], CreateTicketDto.prototype, "orderId", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], CreateTicketDto.prototype, "paymentId", void 0);
__decorate([
    IsIn(['PAYMENT', 'ORDER', 'ACCOUNT', 'HARDWARE', 'DELIVERY', 'OTHER']),
    __metadata("design:type", String)
], CreateTicketDto.prototype, "category", void 0);
__decorate([
    IsString(),
    MinLength(3),
    MaxLength(150),
    __metadata("design:type", String)
], CreateTicketDto.prototype, "subject", void 0);
__decorate([
    IsString(),
    MinLength(5),
    MaxLength(3000),
    __metadata("design:type", String)
], CreateTicketDto.prototype, "message", void 0);
//# sourceMappingURL=create-ticket.dto.js.map