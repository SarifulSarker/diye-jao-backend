import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '@app/decorators';
import {
  PERMISSIONS_KEY,
  RequiredPermission,
} from '@app/decorators/permissions.decorator';
import { PermissionService } from '@app/permissions/permission.service';
import { PUBLIC_PERMISSION_MODULE } from '@app/permissions';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionService: PermissionService,
  ) {}

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest();

    const httpMethod = request.method;

    const requiredPermissionsControllerLevel =
      this.reflector.get<RequiredPermission>(
        PERMISSIONS_KEY,
        context.getClass(),
      );
    const requiredPermissionsMethodLevel =
      this.reflector.get<RequiredPermission>(
        PERMISSIONS_KEY,
        context.getHandler(),
      );

    const finalRequiredPermission =
      requiredPermissionsMethodLevel || requiredPermissionsControllerLevel;

    if (!finalRequiredPermission) {
      return true;
    }

    if (
      finalRequiredPermission?.isPublic ||
      finalRequiredPermission?.permissionModule === PUBLIC_PERMISSION_MODULE
    ) {
      return true;
    }

    const permissionCheckType: RequiredPermission['checkType'] =
      finalRequiredPermission?.checkType || 'all';
    let finalPermissions = [];
    if (
      finalRequiredPermission?.permissionModule &&
      (!finalRequiredPermission?.permissions ||
        !finalRequiredPermission?.permissions?.length)
    ) {
      const methodWiseRequiredPermissions = {
        GET: 'READ',
        POST: 'CREATE',
        PUT: 'UPDATE',
        DELETE: 'DELETE',
      };
      const methodPermission = methodWiseRequiredPermissions[httpMethod];
      if (!methodPermission) {
        //reject request as auto detect permission is not found
        return false;
      }
      finalPermissions = [methodPermission];
    }
    if (
      finalRequiredPermission?.permissions &&
      finalRequiredPermission?.permissions?.length
    ) {
      finalPermissions = finalRequiredPermission.permissions;
    }

    const userPermissions = request.user.roleInfo?.permissions || {};

    const hasPermission =
      permissionCheckType === 'all'
        ? this.permissionService.hasAllPermission({
            requiredPermission: {
              checkType: permissionCheckType,
              permissions: finalPermissions,
              permissionModule: finalRequiredPermission?.permissionModule,
            },
            userPermissions: userPermissions,
          })
        : this.permissionService.hasAnyPermission({
            requiredPermission: {
              checkType: permissionCheckType,
              permissions: finalPermissions,
              permissionModule: finalRequiredPermission?.permissionModule,
            },
            userPermissions: userPermissions,
          });

    return hasPermission;
  }
}
