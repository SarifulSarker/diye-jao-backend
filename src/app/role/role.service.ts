import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';
import { CreateRoleDto, UpdateRoleDto } from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';

@Injectable()
export class RoleService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createRole(dto: CreateRoleDto, issuer: Users) {
    try {
      const existingRole = await this.prisma.roles.findFirst({
        where: { role: dto.role },
      });

      if (existingRole) {
        return {
          status: 400,
          message: 'A role with this name already exists',
        };
      }

      const role = await this.prisma.roles.create({
        data: {
          role: dto.role,
          context: dto.context,
          permissions: dto.permissions ?? {},
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: role.id,
          refereceType: 'ROLE_MANAGEMENT',
          action: 'CREATE',
          context: 'RoleService - createRole',
          description: `Role ${role.role} created by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'Role created successfully',
        data: role,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating role',
        errorStack: error,
        context: 'RoleService - createRole',
      });
    }
  }

  async getAllRoles(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      let filter: any = {};

      if (query.search) {
        filter.role = { contains: query.search, mode: 'insensitive' };
      }

      const [total, roles] = await Promise.all([
        this.prisma.roles.count({ where: filter }),
        this.prisma.roles.findMany({
          where: filter,
          orderBy: { id: 'desc' },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Roles fetched successfully',
        data: roles,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching roles',
        errorStack: error,
        context: 'RoleService - getAllRoles',
      });
    }
  }

  async getRoleByUuid(uuid: string) {
    try {
      const role = await this.prisma.roles.findFirst({ where: { uuid } });

      if (!role) {
        return {
          status: 404,
          message: 'Role not found',
        };
      }

      return {
        status: 200,
        message: 'Role fetched successfully',
        data: role,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching role',
        errorStack: error,
        context: 'RoleService - getRoleByUuid',
      });
    }
  }

  async updateRole(uuid: string, dto: UpdateRoleDto, issuer: Users) {
    try {
      const role = await this.prisma.roles.findFirst({ where: { uuid } });

      if (!role) {
        return {
          status: 404,
          message: 'Role not found',
        };
      }

      if (dto.role && dto.role !== role.role) {
        const existingRole = await this.prisma.roles.findFirst({
          where: { role: dto.role, NOT: { uuid } },
        });

        if (existingRole) {
          return {
            status: 400,
            message: 'A role with this name already exists',
          };
        }
      }

      const updated = await this.prisma.roles.update({
        where: { uuid },
        data: { ...dto },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'ROLE_MANAGEMENT',
          action: 'UPDATE',
          context: 'RoleService - updateRole',
          description: `Role ${updated.role} updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Role updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating role',
        errorStack: error,
        context: 'RoleService - updateRole',
      });
    }
  }

  async deleteRole(uuid: string, issuer: Users) {
    try {
      const role = await this.prisma.roles.findFirst({
        where: { uuid },
        include: { users: true },
      });

      if (!role) {
        return {
          status: 404,
          message: 'Role not found',
        };
      }

      // যেই role এ user assigned আছে, সেটা delete করা যাবে না
      if (role.users.length > 0) {
        return {
          status: 400,
          message: 'Cannot delete a role that is assigned to users',
        };
      }

      await this.prisma.roles.delete({ where: { uuid } });

      await this.actionLogger.logAction(
        {
          referenceId: role.id,
          refereceType: 'ROLE_MANAGEMENT',
          action: 'DELETE',
          context: 'RoleService - deleteRole',
          description: `Role ${role.role} deleted by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Role deleted successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deleting role',
        errorStack: error,
        context: 'RoleService - deleteRole',
      });
    }
  }
}
