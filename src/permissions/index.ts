export enum PermissionModules {
  USER = 'USER',
  ROLE = 'ROLE',
  RESTAURANT = 'RESTAURANT',
  CATEGORY = 'CATEGORY',
  MENU_ITEM = 'MENU_ITEM',
  DELIVERY_CHARGE = 'DELIVERY_CHARGE',
  ORDER = 'ORDER',
  PAYMENT = 'PAYMENT',
  RIDER = 'RIDER',
  DASHBOARD = 'DASHBOARD',
  SETTINGS = 'SETTINGS',
  OFFER = 'OFFER',
  LOG = 'LOG',
}

export const PUBLIC_PERMISSION_MODULE = 'PUBLIC_PERMISSION_MODULE';

export enum ModulePermissions {
  CREATE = 'CREATE',
  READ = 'READ',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

const makePermission = (module: PermissionModules) => {
  return {
    CREATE: 'CREATE',
    READ: 'READ',
    UPDATE: 'UPDATE',
    DELETE: 'DELETE',
  };
};

export const AppPermissions = {
  USER: makePermission(PermissionModules.USER),
  ROLE: makePermission(PermissionModules.ROLE),
  RESTAURANT: makePermission(PermissionModules.RESTAURANT),
  CATEGORY: makePermission(PermissionModules.CATEGORY),
  MENU_ITEM: makePermission(PermissionModules.MENU_ITEM),
  DELIVERY_CHARGE: makePermission(PermissionModules.DELIVERY_CHARGE),
  ORDER: makePermission(PermissionModules.ORDER),
  PAYMENT: makePermission(PermissionModules.PAYMENT),
  RIDER: makePermission(PermissionModules.RIDER),
  DASHBOARD: {
    READ: 'READ',
  },
  SETTINGS: makePermission(PermissionModules.SETTINGS),
};
