import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

export type IPermissionInput = { permission: string; permissionModule: string };

type IStrPermissions = {
  permissionModule: string;
  permissions?: string[];
};

type IObjPermissions = {
  permissionModule?: string;
  permissions: IPermissionInput[];
};

export type RequiredPermission = {
  checkType?: 'any' | 'all';
  isPublic?: boolean;
} & (IStrPermissions | IObjPermissions);

export const Permissions = (permissions: RequiredPermission) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
