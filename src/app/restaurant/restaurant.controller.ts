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

import { RestaurantService } from './restaurant.service';

import { CreateRestaurantDto, UpdateRestaurantDto } from './dto';

import { GetIssuer, PublicRoute } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';

import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('restaurants')
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  @Permissions({
    permissionModule: PermissionModules.RESTAURANT,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  async create(
    @Body() dto: CreateRestaurantDto,

    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.restaurantService.createRestaurant(dto, issuer);

    return res.status(result.status).send(result);
  }

  @PublicRoute()
  @Get()
  async getRestaurants(@Query() query: any, @Res() res: Response) {
    const result = await this.restaurantService.getAllRestaurant(query);

    return res.status(result.status).send(result);
  }

  @PublicRoute()
  @Get(':id')
  async getRestaurantById(@Param('id') id: string, @Res() res: Response) {
    const result = await this.restaurantService.getRestaurantById(id);

    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.RESTAURANT,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRestaurantDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.restaurantService.updateRestaurant(
      id,
      dto,
      issuer,
    );

    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.RESTAURANT,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':uuid')
  async delete(
    @Param('uuid') uuid: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.restaurantService.toggleRestaurantStatus(
      uuid,
      issuer,
    );

    return res.status(result.status).send(result);
  }
}
