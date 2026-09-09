import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { Users } from '@prisma/client';

import { RoleService } from './role.service';
import { CreateRoleDto, UpdateRoleDto } from './dto';

import { GetIssuer } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Permissions({
    permissionModule: PermissionModules.ROLE,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  async create(
    @Body() dto: CreateRoleDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.roleService.createRole(dto, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ROLE,
    permissions: [ModulePermissions.READ],
  })
  @Get()
  async getRoles(@Query() query: any, @Res() res: Response) {
    const result = await this.roleService.getAllRoles(query);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ROLE,
    permissions: [ModulePermissions.READ],
  })
  @Get(':uuid')
  async getRoleByUuid(@Param('uuid') uuid: string, @Res() res: Response) {
    const result = await this.roleService.getRoleByUuid(uuid);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ROLE,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':uuid')
  async update(
    @Param('uuid') uuid: string,
    @Body() dto: UpdateRoleDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.roleService.updateRole(uuid, dto, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ROLE,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':uuid')
  async delete(
    @Param('uuid') uuid: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.roleService.deleteRole(uuid, issuer);
    return res.status(result.status).send(result);
  }
}
