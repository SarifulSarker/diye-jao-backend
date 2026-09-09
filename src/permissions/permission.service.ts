//permission.service.ts
import { RequiredPermission } from '@app/decorators/permissions.decorator';
import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';
export type IAppPermissions = Record<string, Record<string, boolean>>;

@Injectable()
export class PermissionService {
  constructor() {}

  getRole = (issuer: any) => {
    const isSuperAdmin = issuer.roleInfo.role === 'SUPER_ADMIN';

    return {
      isSuperAdmin,
    };
  };

  hasPermission = ({
    userPermissions,
    permission,
    permissionModule,
  }: {
    userPermissions: IAppPermissions;
    permission: string;
    permissionModule: string;
  }) => {
    return (
      Boolean(userPermissions[permissionModule]?.[permission]) ||
      Boolean(userPermissions['GLOBAL']?.hasAllPermission)
    );
  };

  hasAllPermission = ({
    requiredPermission,
    userPermissions,
  }: {
    requiredPermission: RequiredPermission;
    userPermissions: IAppPermissions;
  }) => {
    if (!requiredPermission) {
      return true;
    }

    return requiredPermission.permissions?.every((permission) => {
      const currentModuleName =
        typeof permission === 'string'
          ? requiredPermission.permissionModule
          : permission.permissionModule;
      const currentPermission =
        typeof permission === 'string' ? permission : permission.permission;

      return this.hasPermission({
        userPermissions,
        permission: currentPermission,
        permissionModule: currentModuleName,
      });
    });
  };

  hasAnyPermission = ({
    requiredPermission,
    userPermissions,
  }: {
    requiredPermission: RequiredPermission;
    userPermissions: IAppPermissions;
  }) => {
    return requiredPermission?.permissions?.some((permission) => {
      const currentModuleName =
        typeof permission === 'string'
          ? requiredPermission.permissionModule
          : permission.permissionModule;
      const currentPermission =
        typeof permission === 'string' ? permission : permission.permission;

      return this.hasPermission({
        userPermissions,
        permission: currentPermission,
        permissionModule: currentModuleName,
      });
    });
  };
}
