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
import { Body, Controller, Delete, Get, Post, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, } from '@nestjs/swagger';
import { CurrentUser, } from '../../common/decorators/current-user.decorator.js';
import { Roles, } from '../../common/decorators/roles.decorator.js';
import { Role, } from '../../common/enums/role.enum.js';
import { RegisterPushDeviceDto, } from './dto/register-push-device.dto.js';
import { RemovePushDeviceDto, } from './dto/remove-push-device.dto.js';
import { PushDevicesService, } from './push-devices.service.js';
let PushDevicesController = class PushDevicesController {
    service;
    constructor(service) {
        this.service = service;
    }
    list(userId) {
        return this.service.list(userId);
    }
    register(userId, dto) {
        return this.service.register(userId, dto);
    }
    deactivate(userId, dto) {
        return this.service.deactivate(userId, dto);
    }
    sendTest(userId) {
        return this.service.sendTest(userId);
    }
};
__decorate([
    Get(),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PushDevicesController.prototype, "list", null);
__decorate([
    Post(),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, RegisterPushDeviceDto]),
    __metadata("design:returntype", void 0)
], PushDevicesController.prototype, "register", null);
__decorate([
    Delete(),
    __param(0, CurrentUser('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, RemovePushDeviceDto]),
    __metadata("design:returntype", void 0)
], PushDevicesController.prototype, "deactivate", null);
__decorate([
    Post('test'),
    __param(0, CurrentUser('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PushDevicesController.prototype, "sendTest", null);
PushDevicesController = __decorate([
    ApiTags('User Push Devices'),
    ApiBearerAuth('access-token'),
    Roles(Role.USER),
    Controller('user/devices/push'),
    __metadata("design:paramtypes", [PushDevicesService])
], PushDevicesController);
export { PushDevicesController };
//# sourceMappingURL=push-devices.controller.js.map