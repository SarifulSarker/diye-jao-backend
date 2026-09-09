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

import { CategoryService } from './category.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto';

import { GetIssuer } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Permissions({
    permissionModule: PermissionModules.CATEGORY,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  async create(
    @Body() dto: CreateCategoryDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.categoryService.createCategory(dto, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.CATEGORY,
    permissions: [ModulePermissions.READ],
  })
  @Get()
  async getCategories(@Query() query: any, @Res() res: Response) {
    const result = await this.categoryService.getAllCategories(query);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.CATEGORY,
    permissions: [ModulePermissions.READ],
  })
  @Get(':uuid')
  async getCategoryById(@Param('uuid') uuid: string, @Res() res: Response) {
    const result = await this.categoryService.getCategoryById(uuid);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.CATEGORY,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.categoryService.updateCategory(id, dto, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.CATEGORY,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':id')
  async delete(
    @Param('id') id: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.categoryService.deleteCategory(id, issuer);
    return res.status(result.status).send(result);
  }
}
