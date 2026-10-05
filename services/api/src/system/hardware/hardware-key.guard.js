var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, ServiceUnavailableException, UnauthorizedException, } from '@nestjs/common';
import { ConfigService, } from '@nestjs/config';
import { timingSafeEqual, } from 'node:crypto';
let HardwareKeyGuard = class HardwareKeyGuard {
    config;
    constructor(config) {
        this.config = config;
    }
    canActivate(context) {
        const expected = this.config.get('HARDWARE_API_KEY');
        if (!expected) {
            throw new ServiceUnavailableException('Hardware API is not configured');
        }
        const request = context
            .switchToHttp()
            .getRequest();
        const provided = request.headers['x-hardware-key'];
        if (typeof provided !==
            'string') {
            throw new UnauthorizedException('Invalid hardware credentials');
        }
        const a = Buffer.from(expected);
        const b = Buffer.from(provided);
        if (a.length !==
            b.length ||
            !timingSafeEqual(a, b)) {
            throw new UnauthorizedException('Invalid hardware credentials');
        }
        return true;
    }
};
HardwareKeyGuard = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], HardwareKeyGuard);
export { HardwareKeyGuard };
//# sourceMappingURL=hardware-key.guard.js.map