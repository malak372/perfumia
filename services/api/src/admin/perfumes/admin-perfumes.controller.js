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
import { AdminPerfumesService, } from './admin-perfumes.service.js';
import { AdminPerfumesQueryDto, } from './dto/admin-perfumes-query.dto.js';
import { CreateAdminPerfumeDto, } from './dto/create-admin-perfume.dto.js';
import { UpdateAdminPerfumeDto, } from './dto/update-admin-perfume.dto.js';
let AdminPerfumesController = class AdminPerfumesController {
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
    findOne(id) {
        return this.service.findOne(id);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    activate(id) {
        return this.service.activate(id);
    }
    deactivate(id) {
        return this.service.deactivate(id);
    }
};
__decorate([
    Post(),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateAdminPerfumeDto]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "create", null);
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminPerfumesQueryDto]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "findAll", null);
__decorate([
    Get(':id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "findOne", null);
__decorate([
    Patch(':id'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateAdminPerfumeDto]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "update", null);
__decorate([
    Patch(':id/activate'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "activate", null);
__decorate([
    Patch(':id/deactivate'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminPerfumesController.prototype, "deactivate", null);
AdminPerfumesController = __decorate([
    ApiTags('Admin - Perfumes'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/perfumes'),
    __metadata("design:paramtypes", [AdminPerfumesService])
], AdminPerfumesController);
export { AdminPerfumesController };
//# sourceMappingURL=admin-perfumes.controller.js.map