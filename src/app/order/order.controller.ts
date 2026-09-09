import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';

import { Response } from 'express';
import { Users } from '@prisma/client';

import { OrderService } from './order.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto';

import { GetIssuer, PublicRoute } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async create(
    @Body() dto: CreateOrderDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.orderService.createOrder(dto, issuer);

    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ORDER,
    permissions: [ModulePermissions.READ],
  })
  @Get()
  async getOrders(@Query() query: any, @Res() res: Response) {
    const result = await this.orderService.getAllOrders(query);
    return res.status(result.status).send(result);
  }

  @Get(':uuid')
  async getOrderByUuid(
    @Param('uuid') uuid: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.orderService.getOrderByUuid(uuid, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.ORDER,
    permissions: [ModulePermissions.UPDATE],
  })
  @Patch(':uuid/status')
  async updateStatus(
    @Param('uuid') uuid: string,
    @Body() dto: UpdateOrderStatusDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.orderService.updateOrderStatus(uuid, dto, issuer);
    return res.status(result.status).send(result);
  }
}
