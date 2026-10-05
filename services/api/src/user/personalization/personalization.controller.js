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
import { Controller, Get, Headers, Param, Post, Req, UploadedFile, UseInterceptors, } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags, } from '@nestjs/swagger';
import { FileInterceptor, } from '@nestjs/platform-express';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { PersonalizationService } from './personalization.service.js';
let PersonalizationController = class PersonalizationController {
    service;
    constructor(service) {
        this.service = service;
    }
    uploadVoice(req, guestToken, orderId, file) {
        return this.service.uploadVoiceForOrder(req.user ?? null, orderId, guestToken, file);
    }
    getGift(token) {
        return this.service.getPublicGift(token);
    }
};
__decorate([
    OptionalAuth(),
    RateLimit(20, 60_000),
    Post('user/orders/:orderId/personalization/voice'),
    UseInterceptors(FileInterceptor('file', {
        limits: {
            fileSize: 10 * 1024 * 1024,
            files: 1,
        },
    })),
    ApiConsumes('multipart/form-data'),
    ApiBody({
        schema: {
            type: 'object',
            required: [
                'file',
            ],
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    }),
    __param(0, Req()),
    __param(1, Headers('x-guest-token')),
    __param(2, Param('orderId')),
    __param(3, UploadedFile()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, Object]),
    __metadata("design:returntype", void 0)
], PersonalizationController.prototype, "uploadVoice", null);
__decorate([
    Public(),
    RateLimit(120, 60_000),
    Get('gift/:token'),
    __param(0, Param('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PersonalizationController.prototype, "getGift", null);
PersonalizationController = __decorate([
    ApiTags('Gift Personalization'),
    Controller(),
    __metadata("design:paramtypes", [PersonalizationService])
], PersonalizationController);
export { PersonalizationController };
//# sourceMappingURL=personalization.controller.js.map