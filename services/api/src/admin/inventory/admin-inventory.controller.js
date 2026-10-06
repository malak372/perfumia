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
import { AdminInventoryService, } from './admin-inventory.service.js';
import { AdjustInventoryDto, } from './dto/adjust-inventory.dto.js';
import { AdminInventoryQueryDto, } from './dto/admin-inventory-query.dto.js';
import { InventoryMovementsQueryDto, } from './dto/inventory-movements-query.dto.js';
import { PickInventoryDto, } from './dto/pick-inventory.dto.js';
import { ReleaseInventoryDto, } from './dto/release-inventory.dto.js';
import { ReserveInventoryDto, } from './dto/reserve-inventory.dto.js';
import { RestockInventoryDto, } from './dto/restock-inventory.dto.js';
let AdminInventoryController = class AdminInventoryController {
    service;
    constructor(service) {
        this.service = service;
    }
    findAll(query) {
        return this.service.findAll(query);
    }
    findMovements(query) {
        return this.service.findMovements(query);
    }
    findBin(binId) {
        return this.service.findBin(binId);
    }
    restock(binId, dto) {
        return this.service.restock(binId, dto);
    }
    reserve(binId, dto) {
        return this.service.reserve(binId, dto);
    }
    release(binId, dto) {
        return this.service.release(binId, dto);
    }
    pick(binId, dto) {
        return this.service.pick(binId, dto);
    }
    adjust(binId, dto) {
        return this.service.adjust(binId, dto);
    }
};
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminInventoryQueryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "findAll", null);
__decorate([
    Get('movements'),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [InventoryMovementsQueryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "findMovements", null);
__decorate([
    Get('bins/:binId'),
    __param(0, Param('binId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "findBin", null);
__decorate([
    Post('bins/:binId/restock'),
    __param(0, Param('binId')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, RestockInventoryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "restock", null);
__decorate([
    Post('bins/:binId/reserve'),
    __param(0, Param('binId')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReserveInventoryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "reserve", null);
__decorate([
    Post('bins/:binId/release'),
    __param(0, Param('binId')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReleaseInventoryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "release", null);
__decorate([
    Post('bins/:binId/pick'),
    __param(0, Param('binId')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, PickInventoryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "pick", null);
__decorate([
    Patch('bins/:binId/adjust'),
    __param(0, Param('binId')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, AdjustInventoryDto]),
    __metadata("design:returntype", void 0)
], AdminInventoryController.prototype, "adjust", null);
AdminInventoryController = __decorate([
    ApiTags('Admin - Inventory'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/inventory'),
    __metadata("design:paramtypes", [AdminInventoryService])
], AdminInventoryController);
export { AdminInventoryController };
//# sourceMappingURL=admin-inventory.controller.js.map