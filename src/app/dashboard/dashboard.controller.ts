import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';

import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Permissions({
    permissionModule: PermissionModules.DASHBOARD,
    permissions: [ModulePermissions.READ],
  })
  @Get('order-stats')
  async getOrderStats(@Res() res: Response) {
    const result = await this.dashboardService.getOrderStats();
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.DASHBOARD,
    permissions: [ModulePermissions.READ],
  })
  @Get('counts')
  async getCounts(@Res() res: Response) {
    const result = await this.dashboardService.getCounts();
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.DASHBOARD,
    permissions: [ModulePermissions.READ],
  })
  @Get('restaurant-wise-sell')
  async getRestaurantWiseSell(@Res() res: Response) {
    const result = await this.dashboardService.getRestaurantWiseSell();
    return res.status(result.status).send(result);
  }
}
