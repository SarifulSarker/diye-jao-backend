import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { Users } from '@prisma/client';

import { MenuItemService } from './menu-item.service';
import { CreateMenuItemDto, UpdateMenuItemDto } from './dto';
import { ImageFileValidator } from 'utils/file-validator';

import { GetIssuer, PublicRoute } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

const imageUploadConfig = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
};

@Controller('menu-items')
export class MenuItemController {
  constructor(private readonly menuItemService: MenuItemService) {}

  @Permissions({
    permissionModule: PermissionModules.MENU_ITEM,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  @UseInterceptors(FileInterceptor('image', imageUploadConfig))
  async create(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: CreateMenuItemDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    if (file) {
      const validator = new ImageFileValidator();
      const validation = await validator.isValid(file);

      if (!validation.isValid) {
        return res
          .status(400)
          .send({ message: `${validation.message} - ${validation.file}` });
      }
    }

    const result = await this.menuItemService.createMenuItem(dto, issuer, file);
    return res.status(result.status).send(result);
  }

  @PublicRoute()
  @Get()
  async getMenuItems(@Query() query: any, @Res() res: Response) {
    const result = await this.menuItemService.getAllMenuItems(query);
    return res.status(result.status).send(result);
  }

  @PublicRoute()
  //top selling 2 products
  @Get('top-selling')
  async getTopSellingMenuItems(@Query('limit') limit?: string) {
    const itemLimit = limit ? Number(limit) : 2;

    return this.menuItemService.getTopSellingMenuItems(itemLimit);
  }

  @PublicRoute()
  @Get(':uuid')
  async getMenuItemByUuid(@Param('uuid') uuid: string, @Res() res: Response) {
    const result = await this.menuItemService.getMenuItemByUuid(uuid);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.MENU_ITEM,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':uuid')
  @UseInterceptors(FileInterceptor('image', imageUploadConfig))
  async update(
    @Param('uuid') uuid: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UpdateMenuItemDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    if (file) {
      const validator = new ImageFileValidator();
      const validation = await validator.isValid(file);

      if (!validation.isValid) {
        return res
          .status(400)
          .send({ message: `${validation.message} - ${validation.file}` });
      }
    }

    const result = await this.menuItemService.updateMenuItem(
      uuid,
      dto,
      issuer,
      file,
    );
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.MENU_ITEM,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':uuid')
  async delete(
    @Param('uuid') uuid: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.menuItemService.deleteMenuItem(uuid, issuer);
    return res.status(result.status).send(result);
  }
  //get manu by restaurant uuid
  @PublicRoute()
  @Get(':uuid/menu')
  async getRestaurantMenu(
    @Param('uuid') uuid: string,
    @Query() query: any,
    @Res() res: Response,
  ) {
    const result = await this.menuItemService.getRestaurantWithMenu(
      uuid,
      query,
    );
    return res.status(result.status).send(result);
  }

  //set homepage featured items
  @Permissions({
    permissionModule: PermissionModules.MENU_ITEM,
    permissions: [ModulePermissions.UPDATE],
  })
  @Patch('homepage-featured')
  setHomepageFeaturedItems(@Body('uuids') uuids: string[]) {
    return this.menuItemService.setHomepageFeaturedItems(uuids);
  }
}
