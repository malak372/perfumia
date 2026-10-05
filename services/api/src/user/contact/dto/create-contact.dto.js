var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
export class CreateContactDto {
    name;
    email;
    subject;
    message;
}
__decorate([
    IsString(),
    MinLength(2),
    MaxLength(80),
    __metadata("design:type", String)
], CreateContactDto.prototype, "name", void 0);
__decorate([
    Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value),
    IsEmail(),
    __metadata("design:type", String)
], CreateContactDto.prototype, "email", void 0);
__decorate([
    IsString(),
    MinLength(3),
    MaxLength(150),
    __metadata("design:type", String)
], CreateContactDto.prototype, "subject", void 0);
__decorate([
    IsString(),
    MinLength(5),
    MaxLength(3000),
    __metadata("design:type", String)
], CreateContactDto.prototype, "message", void 0);
//# sourceMappingURL=create-contact.dto.js.map