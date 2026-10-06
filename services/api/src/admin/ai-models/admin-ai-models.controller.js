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
import { AdminAiModelsService, } from './admin-ai-models.service.js';
import { AdminAiModelsQueryDto, } from './dto/admin-ai-models-query.dto.js';
import { CreateAdminAiModelDto, } from './dto/create-admin-ai-model.dto.js';
import { UpdateAdminAiModelDto, } from './dto/update-admin-ai-model.dto.js';
let AdminAiModelsController = class AdminAiModelsController {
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
    enable(id) {
        return this.service.enable(id);
    }
    disable(id) {
        return this.service.disable(id);
    }
};
__decorate([
    Post(),
    __param(0, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateAdminAiModelDto]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "create", null);
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminAiModelsQueryDto]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "findAll", null);
__decorate([
    Get(':id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "findOne", null);
__decorate([
    Patch(':id'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateAdminAiModelDto]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "update", null);
__decorate([
    Patch(':id/enable'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "enable", null);
__decorate([
    Patch(':id/disable'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminAiModelsController.prototype, "disable", null);
AdminAiModelsController = __decorate([
    ApiTags('Admin - AI Models'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/ai-models'),
    __metadata("design:paramtypes", [AdminAiModelsService])
], AdminAiModelsController);
export { AdminAiModelsController };
//# sourceMappingURL=admin-ai-models.controller.js.map