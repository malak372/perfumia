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
import { Body, Controller, Get, Param, Patch, Post, Query, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, } from '@nestjs/swagger';
import { Roles, } from '../../common/decorators/roles.decorator.js';
import { Role, } from '../../common/enums/role.enum.js';
import { AdminBinsService, } from './admin-bins.service.js';
import { AdminBinsQueryDto, } from './dto/admin-bins-query.dto.js';
import { AssignBinPerfumeDto, } from './dto/assign-bin-perfume.dto.js';
import { CreateAdminBinDto, } from './dto/create-admin-bin.dto.js';
import { UpdateAdminBinDto, } from './dto/update-admin-bin.dto.js';
let AdminBinsController = class AdminBinsController {
    service;
    constructor(service) {
        this.service = service;
    }
    create(dto) {
        return this.service.create(dto);
    }
    findAll(query) {
        return this.service.findAll(query);
    }
    findByMarker(markerValue) {
        return this.service.findByMarker(markerValue);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    assignPerfume(id, dto) {
        return this.service.assignPerfume(id, dto.perfumeId);
    }
    unassignPerfume(id) {
        return this.service.unassignPerfume(id);
    }
};
__decorate([
    Post(),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateAdminBinDto]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "create", null);
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminBinsQueryDto]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "findAll", null);
__decorate([
    Get('marker/:markerValue'),
    __param(0, Param('markerValue')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "findByMarker", null);
__decorate([
    Get(':id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "findOne", null);
__decorate([
    Patch(':id'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateAdminBinDto]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "update", null);
__decorate([
    Patch(':id/perfume'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, AssignBinPerfumeDto]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "assignPerfume", null);
__decorate([
    Patch(':id/perfume/unassign'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminBinsController.prototype, "unassignPerfume", null);
AdminBinsController = __decorate([
    ApiTags('Admin - Bins'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/bins'),
    __metadata("design:paramtypes", [AdminBinsService])
], AdminBinsController);
export { AdminBinsController };
//# sourceMappingURL=admin-bins.controller.js.map