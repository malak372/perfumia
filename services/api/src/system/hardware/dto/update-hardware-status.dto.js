var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsIn, IsObject, IsOptional, IsString, MaxLength, } from 'class-validator';
const ALLOWED_STATUSES = [
    'PICKING',
    'PLACING',
    'CLOSING',
    'CONVEYING',
    'QR_SCANNING',
    'DONE',
];
export class UpdateHardwareStatusDto {
    status;
    message;
    details;
}
__decorate([
    IsIn(ALLOWED_STATUSES),
    __metadata("design:type", Object)
], UpdateHardwareStatusDto.prototype, "status", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(1000),
    __metadata("design:type", String)
], UpdateHardwareStatusDto.prototype, "message", void 0);
__decorate([
    IsOptional(),
    IsObject(),
    __metadata("design:type", Object)
], UpdateHardwareStatusDto.prototype, "details", void 0);
//# sourceMappingURL=update-hardware-status.dto.js.map