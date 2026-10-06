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
import { Body, Controller, Get, Param, Patch, Query, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, } from '@nestjs/swagger';
import { Roles, } from '../../common/decorators/roles.decorator.js';
import { Role, } from '../../common/enums/role.enum.js';
import { AdminContactMessagesService, } from './admin-contact-messages.service.js';
import { AdminContactMessagesQueryDto, } from './dto/admin-contact-messages-query.dto.js';
import { ReplyContactMessageDto, } from './dto/reply-contact-message.dto.js';
import { UpdateContactMessageStatusDto, } from './dto/update-contact-message-status.dto.js';
let AdminContactMessagesController = class AdminContactMessagesController {
    service;
    constructor(service) {
        this.service = service;
    }
    findAll(query) {
        return this.service.findAll(query);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    updateStatus(id, dto) {
        return this.service.updateStatus(id, dto);
    }
    reply(id, dto) {
        return this.service.reply(id, dto);
    }
};
__decorate([
    Get(),
    __param(0, Query()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminContactMessagesQueryDto]),
    __metadata("design:returntype", void 0)
], AdminContactMessagesController.prototype, "findAll", null);
__decorate([
    Get(':id'),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminContactMessagesController.prototype, "findOne", null);
__decorate([
    Patch(':id/status'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateContactMessageStatusDto]),
    __metadata("design:returntype", void 0)
], AdminContactMessagesController.prototype, "updateStatus", null);
__decorate([
    Patch(':id/reply'),
    __param(0, Param('id')),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReplyContactMessageDto]),
    __metadata("design:returntype", void 0)
], AdminContactMessagesController.prototype, "reply", null);
AdminContactMessagesController = __decorate([
    ApiTags('Admin - Contact Messages'),
    ApiBearerAuth('access-token'),
    Roles(Role.ADMIN),
    Controller('admin/contact-messages'),
    __metadata("design:paramtypes", [AdminContactMessagesService])
], AdminContactMessagesController);
export { AdminContactMessagesController };
//# sourceMappingURL=admin-contact-messages.controller.js.map