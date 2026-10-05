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
import { BadRequestException, Controller, Get, Headers, Param, Post, Req, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { PaymentsService } from './payments.service.js';
let PaymentsController = class PaymentsController {
    service;
    constructor(service) {
        this.service = service;
    }
    createIntent(req, orderId, guestToken) {
        return this.service.createPaymentIntent(req.user ?? null, orderId, guestToken);
    }
    list(userId) {
        return this.service.list(userId);
    }
    get(userId, id) {
        return this.service.get(userId, id);
    }
    async stripeWebhook(req, signature) {
        if (!signature || !req.rawBody) {
            throw new BadRequestException('Stripe webhook requires rawBody and signature');
        }
        this.service.verifyStripeSignature(req.rawBody, signature);
        let event;
        try {
            event = JSON.parse(req.rawBody.toString('utf8'));
        }
        catch {
            throw new BadRequestException('Invalid Stripe webhook payload');
        }
        return this.service.handleWebhook(event);
    }
};
__decorate([
    OptionalAuth(),
    RateLimit(20, 60_000),
    Post('user/payments/orders/:orderId/intent'),
    __param(0, Req()),
    __param(1, Param('orderId')),
    __param(2, Headers('x-guest-token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "createIntent", null);
__decorate([
    ApiBearerAuth('access-token'),
    Roles(Role.USER),
    Get('user/payments'),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "list", null);
__decorate([
    ApiBearerAuth('access-token'),
    Roles(Role.USER),
    Get('user/payments/:id'),
    __param(0, CurrentUser('id')),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "get", null);
__decorate([
    Public(),
    Post('payments/stripe/webhook'),
    __param(0, Req()),
    __param(1, Headers('stripe-signature')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "stripeWebhook", null);
PaymentsController = __decorate([
    ApiTags('User Payments'),
    Controller(),
    __metadata("design:paramtypes", [PaymentsService])
], PaymentsController);
export { PaymentsController };
//# sourceMappingURL=payments.controller.js.map