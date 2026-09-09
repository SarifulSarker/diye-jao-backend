import { BadRequestException, Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';
import { CreateMenuItemDto, UpdateMenuItemDto } from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';
import { calculateFinalPrice } from 'utils/discount-price-calculate';
import { uploadToCloudinary } from 'utils/cloudinary-upload';

@Injectable()
export class MenuItemService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createMenuItem(
    dto: CreateMenuItemDto,
    issuer: Users,
    file?: Express.Multer.File,
  ) {
    try {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
      });

      if (!restaurant) {
        return {
          status: 404,
          message: 'Restaurant not found',
        };
      }

      if (dto.categoryId) {
        const category = await this.prisma.category.findUnique({
          where: { id: dto.categoryId },
        });

        if (!category) {
          return {
            status: 404,
            message: 'Category not found',
          };
        }
      }

      const existingMenuItem = await this.prisma.menuItem.findFirst({
        where: {
          name: dto.name,
          restaurantId: dto.restaurantId,
        },
      });

      if (existingMenuItem) {
        return {
          status: 400,
          message: 'Menu item already exists in this restaurant',
        };
      }

      let imageUrl: string | undefined;
      if (file) {
        imageUrl = await uploadToCloudinary(file.buffer, 'diye-jao/menu-items');
      }

      const menuItem = await this.prisma.menuItem.create({
        data: {
          name: dto.name,
          description: dto.description,
          price: dto.price,
          imageUrl,
          isAvailable: dto.isAvailable ?? true,
          discountType: dto.discountType ?? null,
          discountValue: dto.discountValue ?? null,
          restaurantId: dto.restaurantId,
          categoryId: dto.categoryId,
          isCombo: dto.isCombo ?? false, // ← add
          isFeatured: dto.isFeatured ?? false, // ← add
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: menuItem.id,
          refereceType: 'MENU_ITEM_MANAGEMENT',
          action: 'CREATE',
          context: 'MenuItemService - createMenuItem',
          description: `Menu item ${menuItem.name} created for restaurant ${restaurant.name} by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'Menu item created successfully',
        data: menuItem,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating menu item',
        errorStack: error,
        context: 'MenuItemService - createMenuItem',
      });
    }
  }

  async getAllMenuItems(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      let filter: any = {};

      if (query.search) {
        filter.name = { contains: query.search, mode: 'insensitive' };
      }
      if (query.categoryName) {
        filter.category = {
          name: { equals: query.categoryName, mode: 'insensitive' },
        };
      }
      if (query.restaurantId) {
        filter.restaurantId = Number(query.restaurantId);
      }
      if (query.isAvailable !== undefined) {
        filter.isAvailable = query.isAvailable === 'true';
      }

      const [total, menuItems] = await Promise.all([
        this.prisma.menuItem.count({ where: filter }),
        this.prisma.menuItem.findMany({
          where: filter,
          include: { restaurant: true, category: true },
          orderBy: [
            { homepagePosition: { sort: 'asc', nulls: 'last' } }, // ✅ admin-picked 8 first
            { isFeatured: 'desc' },
            { id: 'desc' },
          ],
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      const enrichedItems = menuItems.map((item) => ({
        ...item,
        finalPrice: calculateFinalPrice(
          Number(item.price),
          item.discountType,
          item.discountValue ? Number(item.discountValue) : null,
        ),
      }));

      return {
        status: 200,
        message: 'Menu items fetched successfully',
        data: enrichedItems,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching menu items',
        errorStack: error,
        context: 'MenuItemService - getAllMenuItems',
      });
    }
  }
  // for set item in homepage featured items, only 8 items can be set
  async setHomepageFeaturedItems(uuids: string[]) {
    try {
      if (!uuids?.length || uuids.length > 8) {
        return { status: 404, message: 'Invalid number of uuids provided' };
      }

      await this.prisma.$transaction(async (tx) => {
        // ১) পুরনো সব position unset — unique constraint clash এড়াতে
        await tx.menuItem.updateMany({
          data: { homepagePosition: null },
          where: { homepagePosition: { not: null } },
        });

        // ২) নতুন order অনুযায়ী বসাও
        for (let i = 0; i < uuids.length; i++) {
          await tx.menuItem.update({
            where: { uuid: uuids[i] }, // ⚠️ uuid দিয়ে, id দিয়ে না
            data: { homepagePosition: i + 1 },
          });
        }
      });

      return {
        status: 200,
        message: 'Homepage featured items updated successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error setting homepage featured items',
        errorStack: error,
        context: 'MenuItemService - setHomepageFeaturedItems',
      });
    }
  }

  async getMenuItemByUuid(uuid: string) {
    try {
      const menuItem = await this.prisma.menuItem.findFirst({
        where: { uuid }, // ✅ id না, uuid
        include: { restaurant: true, category: true },
      });

      if (!menuItem) {
        return {
          status: 404,
          message: 'Menu item not found',
        };
      }

      const finalPrice = calculateFinalPrice(
        Number(menuItem.price),
        menuItem.discountType,
        menuItem.discountValue ? Number(menuItem.discountValue) : null,
      );

      return {
        status: 200,
        message: 'Menu item fetched successfully',
        data: { ...menuItem, finalPrice },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching menu item',
        errorStack: error,
        context: 'MenuItemService - getMenuItemByUuid',
      });
    }
  }

  async updateMenuItem(
    uuid: string,
    dto: UpdateMenuItemDto,
    issuer: Users,
    file?: Express.Multer.File,
  ) {
    try {
      const menuItem = await this.prisma.menuItem.findFirst({
        where: { uuid }, // ✅
      });

      if (!menuItem) {
        return {
          status: 404,
          message: 'Menu item not found',
        };
      }

      const targetRestaurantId = dto.restaurantId || menuItem.restaurantId;
      const targetName = dto.name || menuItem.name;

      if (dto.restaurantId) {
        const restaurant = await this.prisma.restaurant.findUnique({
          where: { id: dto.restaurantId },
        });
        if (!restaurant) {
          return {
            status: 404,
            message: 'Restaurant not found',
          };
        }
      }

      if (dto.categoryId) {
        const category = await this.prisma.category.findUnique({
          where: { id: dto.categoryId },
        });
        if (!category) {
          return {
            status: 404,
            message: 'Category not found',
          };
        }
      }

      if (dto.name || dto.restaurantId) {
        const existingMenuItem = await this.prisma.menuItem.findFirst({
          where: {
            name: targetName,
            restaurantId: targetRestaurantId,
            NOT: { uuid }, // ✅ id না, uuid
          },
        });

        if (existingMenuItem) {
          return {
            status: 400,
            message: 'Menu item name already exists in this restaurant',
          };
        }
      }

      let imageUrl: string | undefined;
      if (file) {
        imageUrl = await uploadToCloudinary(
          file.buffer,
          'food-chai/menu-items',
        );
      }

      const updated = await this.prisma.menuItem.update({
        where: { uuid }, // ✅
        data: {
          ...dto,
          ...(imageUrl && { imageUrl }), // নতুন ছবি দিলে তবেই imageUrl বদলাবে, নাহলে পুরনোটাই থাকবে
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'MENU_ITEM_MANAGEMENT',
          action: 'UPDATE',
          context: 'MenuItemService - updateMenuItem',
          description: `Menu item ${updated.name} updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Menu item updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating menu item',
        errorStack: error,
        context: 'MenuItemService - updateMenuItem',
      });
    }
  }

  async deleteMenuItem(uuid: string, issuer: Users) {
    try {
      const menuItem = await this.prisma.menuItem.findFirst({
        where: { uuid }, // ✅
      });

      if (!menuItem) {
        return {
          status: 404,
          message: 'Menu item not found',
        };
      }

      await this.prisma.menuItem.delete({
        where: { uuid }, // ✅
      });

      await this.actionLogger.logAction(
        {
          referenceId: menuItem.id,
          refereceType: 'MENU_ITEM_MANAGEMENT',
          action: 'DELETE',
          context: 'MenuItemService - deleteMenuItem',
          description: `Menu item ${menuItem.name} deleted by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Menu item deleted successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deleting menu item',
        errorStack: error,
        context: 'MenuItemService - deleteMenuItem',
      });
    }
  }
  async getRestaurantWithMenu(uuid: string, query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 12;

      const restaurant = await this.prisma.restaurant.findUnique({
        where: { uuid },
        select: {
          id: true,
          uuid: true,
          name: true,
          logoUrl: true,
          address: true,
          isOpen: true,
          isActive: true,
        },
      });

      if (!restaurant) {
        return { status: 404, message: 'Restaurant not found' };
      }

      const filter = {
        restaurantId: restaurant.id,
        isAvailable: true,
      };

      const [total, menuItems] = await Promise.all([
        this.prisma.menuItem.count({ where: filter }),
        this.prisma.menuItem.findMany({
          where: filter,
          select: {
            id: true,
            uuid: true,
            name: true,
            description: true,
            price: true,
            imageUrl: true,
            discountType: true,
            discountValue: true,
            category: {
              select: { id: true, uuid: true, name: true },
            },
          },
          orderBy: { id: 'desc' },
          skip: page * pageSize,
          take: pageSize,
        }),
      ]);

      const enrichedItems = menuItems.map((item) => ({
        ...item,
        finalPrice: calculateFinalPrice(
          Number(item.price),
          item.discountType,
          item.discountValue ? Number(item.discountValue) : null,
        ),
      }));

      return {
        status: 200,
        message: 'Restaurant menu fetched successfully',
        data: {
          restaurant,
          menuItems: enrichedItems,
          meta: {
            total,
            page: page + 1,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
          },
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching restaurant menu',
        errorStack: error,
        context: 'RestaurantService - getRestaurantWithMenu',
      });
    }
  }

  async getTopSellingMenuItems(limit = 2) {
    try {
      const topSelling = await this.prisma.orderItem.groupBy({
        by: ['menuItemId'],
        _sum: {
          quantity: true,
        },
        orderBy: {
          _sum: {
            quantity: 'desc',
          },
        },
        take: limit,
      });

      if (!topSelling.length) {
        return {
          status: 200,
          message: 'No top selling items found',
          data: [],
        };
      }

      const menuItemIds = topSelling.map((item) => item.menuItemId);

      const menuItems = await this.prisma.menuItem.findMany({
        where: {
          id: {
            in: menuItemIds,
          },
          isAvailable: true,
        },
        include: {
          restaurant: {
            select: {
              id: true,
              uuid: true,
              name: true,
              logoUrl: true,
            },
          },
          category: {
            select: {
              id: true,
              uuid: true,
              name: true,
            },
          },
        },
      });

      // groupBy result-এর selling order preserve করা
      const data = topSelling
        .map((selling) => {
          const menuItem = menuItems.find(
            (item) => item.id === selling.menuItemId,
          );

          if (!menuItem) return null;

          return {
            ...menuItem,
            totalSold: selling._sum.quantity ?? 0,
          };
        })
        .filter(Boolean);

      return {
        status: 200,
        message: 'Top selling menu items fetched successfully',
        data,
      };
    } catch (error) {
      throw error;
    }
  }
}
