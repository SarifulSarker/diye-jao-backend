import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';

import {
  CreateRestaurantDto,
  UpdateRestaurantDto,
} from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';

@Injectable()
export class RestaurantService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createRestaurant(
    dto: CreateRestaurantDto,
    issuer: Users,
  ) {
    try {
      const existingRestaurant =
        await this.prisma.restaurant.findFirst({
          where: {
            name: dto.name,
          },
        });

      if (existingRestaurant) {
        return {
          status: 400,
          message: 'Restaurant already exists',
        };
      }

      const restaurant =
        await this.prisma.restaurant.create({
          data: {
            name: dto.name,
            logoUrl: dto.logoUrl,
            address: dto.address,
            isOpen: dto.isOpen ?? true,
            isActive: dto.isActive ?? true,
          },
        });

      await this.actionLogger.logAction(
        {
          referenceId: restaurant.id,

          refereceType: 'RESTAURANT_MANAGEMENT',

          action: 'CREATE',

          context: 'RestaurantService - createRestaurant',

          description: `${restaurant.name} created successfully by ${issuer.name}`,

          additionalInfo: null,
        },

        issuer.id,
      );

      return {
        status: 201,

        message: 'Restaurant created successfully',

        data: restaurant,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating restaurant',

        errorStack: error,

        context: 'RestaurantService - createRestaurant',
      });
    }
  }

  async getAllRestaurant(query: any) {
    try {
      const page = query.page
        ? Number(query.page) - 1
        : 0;

      const pageSize = query.pageSize
        ? Number(query.pageSize)
        : 10;

      let filter: any = {};

      if (query.search) {
        filter.name = {
          contains: query.search,

          mode: 'insensitive',
        };
      }

      const [total, restaurants] =
        await Promise.all([
          this.prisma.restaurant.count({
            where: filter,
          }),

          this.prisma.restaurant.findMany({
            where: filter,

            include: {
              categories: true,
              menuItems: true,
              orders: true,
             
            },

            orderBy: {
              createdAt: 'desc',
            },

            skip: query.pageLess
              ? 0
              : page * pageSize,

            take: query.pageLess
              ? undefined
              : pageSize,
          }),
        ]);

      return {
        status: 200,

        message: 'Restaurants fetched successfully',

        data: restaurants,

        meta: {
          total,

          page: page + 1,

          pageSize,

          totalPages: Math.ceil(
            total / pageSize,
          ),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching restaurants',

        errorStack: error,

        context: 'RestaurantService - getAllRestaurant',
      });
    }
  }

  async getRestaurantById(id: string) {
    try {
      const restaurant =
        await this.prisma.restaurant.findFirst({
          where: {
            id: Number(id),
          },

          include: {
            categories: true,
            menuItems: true,
            orders: true,
            reviews: true,
          },
        });

      if (!restaurant) {
        return {
          status: 404,

          message: 'Restaurant not found',
        };
      }

      return {
        status: 200,

        message: 'Restaurant fetched successfully',

        data: restaurant,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching restaurant',

        errorStack: error,

        context: 'RestaurantService - getRestaurantById',
      });
    }
  }

  async updateRestaurant(
    id: string,
    dto: UpdateRestaurantDto,
    issuer: Users,
  ) {
    try {
      const restaurant =
        await this.prisma.restaurant.findFirst({
          where: {
            id: Number(id),
          },
        });

      if (!restaurant) {
        return {
          status: 404,

          message: 'Restaurant not found',
        };
      }

      if (
        dto.name &&
        dto.name !== restaurant.name
      ) {
        const existingRestaurant =
          await this.prisma.restaurant.findFirst({
            where: {
              name: dto.name,

              NOT: {
                id: Number(id),
              },
            },
          });

        if (existingRestaurant) {
          return {
            status: 400,

            message: 'Restaurant already exists',
          };
        }
      }

      const updated =
        await this.prisma.restaurant.update({
          where: {
            id: Number(id),
          },

          data: {
            ...dto,
          },
        });

      await this.actionLogger.logAction(
        {
          referenceId: id,

          refereceType: 'RESTAURANT_MANAGEMENT',

          action: 'UPDATE',

          context: 'RestaurantService - updateRestaurant',

          description: `${updated.name} updated by ${issuer.name}`,

          additionalInfo: null,
        },

        issuer.id,
      );

      return {
        status: 200,

        message: 'Restaurant updated successfully',

        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating restaurant',

        errorStack: error,

        context: 'RestaurantService - updateRestaurant',
      });
    }
  }

  async deleteRestaurant(
    id: string,
    issuer: Users,
  ) {
    try {
      const restaurant =
        await this.prisma.restaurant.findFirst({
          where: {
            id: Number(id),
          },
        });

      if (!restaurant) {
        return {
          status: 404,

          message: 'Restaurant not found',
        };
      }

      await this.prisma.restaurant.update({
        where: {
          id: Number(id),
        },

        data: {
          isActive: !restaurant.isActive,
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: id,

          refereceType: 'RESTAURANT_MANAGEMENT',

          action: 'DELETE',

          context: 'RestaurantService - deleteRestaurant',

          description: `${restaurant.name} deleted by ${issuer.name}`,

          additionalInfo: null,
        },

        issuer.id,
      );

      return {
        status: 200,

        message: 'Restaurant deleted successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deleting restaurant',

        errorStack: error,

        context: 'RestaurantService - deleteRestaurant',
      });
    }
  }
}