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
import { Controller, Get, Param, Patch, Query, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, } from '@nestjs/swagger';
import { Roles, } from '../../common/decorators/roles.decorator.js';
import { Role, } from '../../common/enums/role.enum.js';
import { AdminHardwareJobsService, } from './admin-hardware-jobs.service.js';
import { AdminHardwareJobsQueryDto, } from './dto/admin-hardware-jobs-query.dto.js';
import { AdminHardwareJobEventsQueryDto, } from './dto/admin-hardware-job-events-query.dto.js';
let AdminHardwareJobsController = class AdminHardwareJobsController {
    service;
    constructor(service) {
        this.service = service;
    }
    findAll(query) {
        return this.service.findAll(query);
    }
    findEvents(query) {
        return this.service.findEvents(query);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    retry(id) {
        return this.service.retry(id);
    }
    cancel(id) {
        return this.service.cancel(id);
    }
};
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminHardwareJobsQueryDto]),
    __metadata("design:returntype", void 0)
], AdminHardwareJobsController.prototype, "findAll", null);
__decorate([
    Get('events'),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminHardwareJobEventsQueryDto]),
    __metadata("design:returntype", void 0)
], AdminHardwareJobsController.prototype, "findEvents", null);
__decorate([
    Get(':id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminHardwareJobsController.prototype, "findOne", null);
__decorate([
    Patch(':id/retry'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminHardwareJobsController.prototype, "retry", null);
__decorate([
    Patch(':id/cancel'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminHardwareJobsController.prototype, "cancel", null);
AdminHardwareJobsController = __decorate([
    ApiTags('Admin - Hardware Jobs'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/hardware-jobs'),
    __metadata("design:paramtypes", [AdminHardwareJobsService])
], AdminHardwareJobsController);
export { AdminHardwareJobsController };
//# sourceMappingURL=admin-hardware-jobs.controller.js.map