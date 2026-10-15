import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { LogService } from './log.service';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';

@Controller('logs')
export class LogController {
  constructor(private logService: LogService) {}

  @Permissions({
    permissionModule: PermissionModules.LOG,
    permissions: [ModulePermissions.READ],
  })
  @Get('user-logs')
  async getUserLogs(
    @Query('referenceType') referenceType: string,
    @Query('referenceId') referenceId: string,
    @Query('action') action: any,
    @Query() query: any,
  ) {
    return this.logService.getUserLogs(
      query,
      referenceType,
      referenceId,
      action,
    );
  }

  @Get('error-logs')
  async getErrorLogs(@Query() query: any) {
    return this.logService.getErrorLogs(query);
  }
}
