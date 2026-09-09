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

import { DeliveryChargeService } from './delivery-charge.service';
import { CreateDeliveryChargeDto, UpdateDeliveryChargeDto } from './dto';

import { GetIssuer, PublicRoute } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('delivery-charges')
export class DeliveryChargeController {
  constructor(private readonly deliveryChargeService: DeliveryChargeService) {}

  @Permissions({
    permissionModule: PermissionModules.DELIVERY_CHARGE,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  async create(
    @Body() dto: CreateDeliveryChargeDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.deliveryChargeService.createDeliveryCharge(dto, issuer);
    return res.status(result.status).send(result);
  }


  @PublicRoute()
  @Get()
  async getDeliveryCharges(@Query() query: any, @Res() res: Response) {
    const result = await this.deliveryChargeService.getAllDeliveryCharges(query);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.DELIVERY_CHARGE,
    permissions: [ModulePermissions.READ],
  })
  @Get(':uuid')
  async getDeliveryChargeById(@Param('uuid') uuid: string, @Res() res: Response) {
    const result = await this.deliveryChargeService.getDeliveryChargeById(uuid);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.DELIVERY_CHARGE,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':uuid')
  async update(
    @Param('uuid') uuid: string,
    @Body() dto: UpdateDeliveryChargeDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.deliveryChargeService.updateDeliveryCharge(uuid, dto, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.DELIVERY_CHARGE,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':id')
  async delete(
    @Param('id') id: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.deliveryChargeService.deleteDeliveryCharge(id, issuer);
    return res.status(result.status).send(result);
  }
}
