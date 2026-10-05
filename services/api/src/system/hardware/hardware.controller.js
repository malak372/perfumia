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
import { Body, Controller, Get, Param, Patch, Post, UseGuards, } from '@nestjs/common';
import { ApiHeader, ApiTags, } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { ReportHardwareErrorDto } from './dto/report-hardware-error.dto.js';
import { ScanBoxQrDto } from './dto/scan-box-qr.dto.js';
import { UpdateHardwareStatusDto } from './dto/update-hardware-status.dto.js';
import { HardwareKeyGuard } from './hardware-key.guard.js';
import { HardwareService } from './hardware.service.js';
let HardwareController = class HardwareController {
    service;
    constructor(service) {
        this.service = service;
    }
    next() {
        return this.service.claimNextJob();
    }
    get(id) {
        return this.service.getJobPayload(id);
    }
    updateStatus(id, dto) {
        return this.service.updateStatus(id, dto);
    }
    associateBoxQr(id, dto) {
        return this.service.associateBoxQr(id, dto);
    }
    reportError(id, dto) {
        return this.service.reportError(id, dto);
    }
    retry(id) {
        return this.service.retry(id);
    }
};
__decorate([
    Post('jobs/next'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "next", null);
__decorate([
    Get('jobs/:id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "get", null);
__decorate([
    Patch('jobs/:id/status'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateHardwareStatusDto]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "updateStatus", null);
__decorate([
    Post('jobs/:id/box-qr'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ScanBoxQrDto]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "associateBoxQr", null);
__decorate([
    Post('jobs/:id/error'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReportHardwareErrorDto]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "reportError", null);
__decorate([
    Post('jobs/:id/retry'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "retry", null);
HardwareController = __decorate([
    ApiTags('System Hardware'),
    ApiHeader({
        name: 'X-Hardware-Key',
        required: true,
    }),
    Public(),
    UseGuards(HardwareKeyGuard),
    RateLimit(240, 60_000),
    Controller('system/hardware'),
    __metadata("design:paramtypes", [HardwareService])
], HardwareController);
export { HardwareController };
//# sourceMappingURL=hardware.controller.js.map