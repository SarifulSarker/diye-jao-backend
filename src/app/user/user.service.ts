import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../modules/prisma/prisma.service';
import {
  CreateUserDto,
  UpdatePasswordDto,
  UpdateProfileDto,
  UpdateUserDto,
} from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';
import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from 'utils/cloudinary-upload';

@Injectable()
export class UserService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createUser(dto: CreateUserDto, issuer: Users) {
    try {
      const existingPhone = await this.prisma.users.findFirst({
        where: { phone: dto.phone },
      });

      if (existingPhone) {
        return {
          status: 400,
          message: 'A user with this phone number already exists',
        };
      }

      if (dto.email) {
        const existingEmail = await this.prisma.users.findFirst({
          where: { email: dto.email },
        });

        if (existingEmail) {
          return {
            status: 400,
            message: 'A user with this email already exists',
          };
        }
      }

      if (dto.roleId) {
        const role = await this.prisma.roles.findUnique({
          where: { id: dto.roleId },
        });

        if (!role) {
          return {
            status: 404,
            message: 'Role not found',
          };
        }
      }

      const hashedPassword = '123456';

      const user = await this.prisma.users.create({
        data: {
          name: dto.name,
          phone: dto.phone,
          email: dto.email,
          password: hashedPassword,
          profileImg: dto.profileImg,
          roleId: dto.roleId,
        },
      });

      const { password: _, ...safeUser } = user; // response এ hashed password ও পাঠানো হবে না

      await this.actionLogger.logAction(
        {
          referenceId: user.id,
          refereceType: 'USER_MANAGEMENT',
          action: 'CREATE',
          context: 'UserService - createUser',
          description: `User ${user.name} created by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'User created successfully',
        data: safeUser,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating user',
        errorStack: error,
        context: 'UserService - createUser',
      });
    }
  }

  async getAllUsers(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      let filter: any = {};

      if (query.search) {
        filter.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      if (query.roleId) {
        filter.roleId = Number(query.roleId);
      }

      if (query.isActive !== undefined) {
        filter.isActive = query.isActive === 'true';
      }

      const [total, users] = await Promise.all([
        this.prisma.users.count({ where: filter }),
        this.prisma.users.findMany({
          where: filter,
          select: {
            id: true,
            uuid: true,
            name: true,
            phone: true,
            email: true,
            profileImg: true,
            isActive: true,
            createdAt: true,
            roleInfo: { select: { id: true, role: true, context: true } },
            // password ইচ্ছাকৃতভাবে select করা হচ্ছে না
          },
          orderBy: { id: 'desc' },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Users fetched successfully',
        data: users,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching users',
        errorStack: error,
        context: 'UserService - getAllUsers',
      });
    }
  }

  async getUserByUuid(uuid: string) {
    try {
      const user = await this.prisma.users.findFirst({
        where: { uuid },
        select: {
          id: true,
          uuid: true,
          name: true,
          phone: true,
          email: true,
          profileImg: true,
          isActive: true,
          createdAt: true,
          roleInfo: { select: { id: true, role: true, context: true } },
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found',
        };
      }

      return {
        status: 200,
        message: 'User fetched successfully',
        data: user,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching user',
        errorStack: error,
        context: 'UserService - getUserByUuid',
      });
    }
  }

  async updateUser(uuid: string, dto: UpdateUserDto, issuer: Users) {
    try {
      const user = await this.prisma.users.findFirst({ where: { uuid } });

      if (!user) {
        return {
          status: 404,
          message: 'User not found',
        };
      }

      if (dto.phone && dto.phone !== user.phone) {
        const existingPhone = await this.prisma.users.findFirst({
          where: { phone: dto.phone, NOT: { uuid } },
        });

        if (existingPhone) {
          return {
            status: 400,
            message: 'A user with this phone number already exists',
          };
        }
      }

      if (dto.email && dto.email !== user.email) {
        const existingEmail = await this.prisma.users.findFirst({
          where: { email: dto.email, NOT: { uuid } },
        });

        if (existingEmail) {
          return {
            status: 400,
            message: 'A user with this email already exists',
          };
        }
      }

      if (dto.roleId) {
        const role = await this.prisma.roles.findUnique({
          where: { id: dto.roleId },
        });

        if (!role) {
          return {
            status: 404,
            message: 'Role not found',
          };
        }
      }

      const updated = await this.prisma.users.update({
        where: { uuid },
        data: { ...dto },
      });

      const { password: _, ...safeUser } = updated;

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'USER_MANAGEMENT',
          action: 'UPDATE',
          context: 'UserService - updateUser',
          description: `User ${updated.name} updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'User updated successfully',
        data: safeUser,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating user',
        errorStack: error,
        context: 'UserService - updateUser',
      });
    }
  }

  async toggleUserStatus(uuid: string, issuer: Users) {
    try {
      const user = await this.prisma.users.findFirst({ where: { uuid } });

      if (!user) {
        return {
          status: 404,
          message: 'User not found',
        };
      }

      const updated = await this.prisma.users.update({
        where: { uuid },
        data: { isActive: !user.isActive },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'USER_MANAGEMENT',
          action: 'STATUS_CHANGE',
          context: 'UserService - toggleUserStatus',
          description: `User ${updated.name} ${updated.isActive ? 'activated' : 'deactivated'} by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: `User marked as ${updated.isActive ? 'active' : 'inactive'}`,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error changing user status',
        errorStack: error,
        context: 'UserService - toggleUserStatus',
      });
    }
  }

  //below methods are for user to update their own profile and password
  async updateProfile(
    dto: UpdateProfileDto,
    issuer: Users,
    file?: Express.Multer.File,
  ) {
    try {
      if (!issuer?.id) {
        return {
          status: 401,
          message: 'Unauthorized',
        };
      }

      const user = await this.prisma.users.findUnique({
        where: {
          id: issuer.id,
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found',
        };
      }

      // =========================
      // Validate empty request
      // =========================
      const name = dto.name?.trim();
      const email = dto.email?.trim();

      if (!name && !email && !file) {
        return {
          status: 400,
          message: 'Please provide at least one profile field to update',
        };
      }
      // Email change হলে duplicate check
      if (dto.email && dto.email !== user.email) {
        const existingEmail = await this.prisma.users.findFirst({
          where: {
            email: dto.email,
            NOT: {
              id: user.id,
            },
          },
        });

        if (existingEmail) {
          return {
            status: 400,
            message: 'A user with this email already exists',
          };
        }
      }

      let profileImg: string | undefined;

      // New image upload
      if (file) {
        profileImg = await uploadToCloudinary(
          file.buffer,
          'diye-jao/profile-images',
        );
      }

      const updated = await this.prisma.users.update({
        where: {
          id: issuer.id,
        },
        data: {
          ...(dto.name !== undefined && {
            name: dto.name,
          }),

          ...(dto.email !== undefined && {
            email: dto.email,
          }),

          ...(profileImg !== undefined && {
            profileImg,
          }),
        },
        select: {
          id: true,
          uuid: true,
          name: true,
          phone: true,
          email: true,
          profileImg: true,
          isActive: true,
          createdAt: true,
        },
      });

      // New image successfully saved হলে old image delete
      if (file && user.profileImg) {
        try {
          await deleteFromCloudinary(user.profileImg);
        } catch (error) {
          // Image delete fail হলেও profile update fail করাবো না
          console.error('Failed to delete old profile image:', error);
        }
      }

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'USER_MANAGEMENT',
          action: 'UPDATE',
          context: 'UserService - updateProfile',
          description: `User ${updated.name} updated their profile`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Profile updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating profile',
        errorStack: error,
        context: 'UserService - updateProfile',
      });
    }
  }

  // =========================password update for user =========================
  async updateMyPassword(dto: UpdatePasswordDto, issuer: Users) {
    try {
      if (dto.newPassword !== dto.confirmPassword) {
        return {
          status: 400,
          message: 'New password and confirm password do not match',
        };
      }

      if (dto.currentPassword === dto.newPassword) {
        return {
          status: 400,
          message: 'New password must be different from current password',
        };
      }

      const user = await this.prisma.users.findUnique({
        where: {
          id: issuer.id,
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found',
        };
      }

      const isCurrentPasswordValid = await bcrypt.compare(
        dto.currentPassword,
        user.password,
      );

      if (!isCurrentPasswordValid) {
        return {
          status: 400,
          message: 'Current password is incorrect',
        };
      }

      const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

      const updated = await this.prisma.users.update({
        where: {
          id: issuer.id,
        },
        data: {
          password: hashedPassword,
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'USER_MANAGEMENT',
          action: 'PASSWORD_CHANGE',
          context: 'UserService - updateMyPassword',
          description: `Password changed by ${updated.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Password changed successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error changing password',
        errorStack: error,
        context: 'UserService - updateMyPassword',
      });
    }
  }

  // =========================dashboard stats for user =========================
  async getDashboardStats(customerId: number) {
    const [totalOrders, runningOrders, amountSpentResult] = await Promise.all([
      this.prisma.order.count({
        where: { customerId },
      }),

      this.prisma.order.count({
        where: {
          customerId,
          status: { in: ['PENDING'] }, // running states — enum-e ar states thakle এখানে যোগ করুন
        },
      }),

      this.prisma.order.aggregate({
        where: { customerId, status: 'DELIVERED' }, // শুধু completed order-এর amount count হবে
        _sum: { total: true },
      }),
    ]);

    return {
      totalOrders,
      runningOrders,
      amountSpent: amountSpentResult._sum.total ?? 0,
    };
  }

  async getMyOrders(customerId: number, page = 1, limit = 10, status?: string) {
    const skip = (page - 1) * limit;

    const where = {
      customerId,
      ...(status && { status: status as any }), // OrderStatus enum হলে proper cast/type লাগবে
    };

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          uuid: true,
          orderNumber: true,
          status: true,
          subtotal: true,
          deliveryFee: true,
          total: true,
          createdAt: true,
          restaurant: {
            select: { id: true, name: true, logoUrl: true },
          },
          items: {
            select: {
              id: true,
              quantity: true,
              priceAtOrder: true,
              menuItem: {
                select: { id: true, name: true },
              },
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
