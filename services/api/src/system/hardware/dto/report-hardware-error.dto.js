var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { IsObject, IsOptional, IsString, MaxLength, MinLength, } from 'class-validator';
export class ReportHardwareErrorDto {
    errorCode;
    errorMessage;
    details;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], ReportHardwareErrorDto.prototype, "errorCode", void 0);
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(1000),
    __metadata("design:type", String)
], ReportHardwareErrorDto.prototype, "errorMessage", void 0);
__decorate([
    IsOptional(),
    IsObject(),
    __metadata("design:type", Object)
], ReportHardwareErrorDto.prototype, "details", void 0);
//# sourceMappingURL=report-hardware-error.dto.js.map