var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { ContactService } from './contact.service.js';
let ContactController = class ContactController {
    service;
    constructor(service) {
        this.service = service;
    }
    create(req, dto) { return this.service.create(req.user?.id ?? null, dto); }
};
__decorate([
    OptionalAuth(),
    RateLimit(5, 10 * 60_000),
    Post(),
    __param(0, Req()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateContactDto]),
    __metadata("design:returntype", void 0)
], ContactController.prototype, "create", null);
ContactController = __decorate([
    ApiTags('Contact'),
    Controller('contact'),
    __metadata("design:paramtypes", [ContactService])
], ContactController);
export { ContactController };
//# sourceMappingURL=contact.controller.js.map