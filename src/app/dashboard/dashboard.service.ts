import { Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';
import { ErrorLogger } from 'utils/error-logger';

@Injectable()
export class DashboardService {
  constructor(
    private prisma: PrismaService,
    private errorLogger: ErrorLogger,
  ) {}

  // ─────────────────────────────────────────────
  // 1. Order Stats (today + overall)
  // ─────────────────────────────────────────────
  async getOrderStats() {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const excludeCancelled = {
        status: { not: OrderStatus.CANCELLED },
      };

      const [todayAgg, overallAgg] = await Promise.all([
        this.prisma.order.aggregate({
          where: { ...excludeCancelled, createdAt: { gte: todayStart } },
          _count: { _all: true },
          _sum: { total: true, deliveryFee: true },
        }),
        this.prisma.order.aggregate({
          where: excludeCancelled,
          _count: { _all: true },
          _sum: { total: true, deliveryFee: true },
        }),
      ]);

      const data = {
        today: {
          totalOrders: todayAgg._count._all,
          totalSell: Number(todayAgg._sum.total ?? 0),
          totalDeliveryCharge: Number(todayAgg._sum.deliveryFee ?? 0),
        },
        overall: {
          totalOrders: overallAgg._count._all,
          totalSell: Number(overallAgg._sum.total ?? 0),
          totalDeliveryCharge: Number(overallAgg._sum.deliveryFee ?? 0),
        },
      };

      return {
        status: 200,
        message: 'Order stats fetched successfully',
        data,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching order stats',
        errorStack: error,
        context: 'DashboardService - getOrderStats',
      });
    }
  }

  // ─────────────────────────────────────────────
  // 2. Total Customer + Total Restaurant
  // ─────────────────────────────────────────────
  async getCounts() {
    try {
      const [totalCustomer, totalRestaurant] = await Promise.all([
        this.prisma.users.count({ where: { roleId: null } }),
        this.prisma.restaurant.count(),
      ]);

      return {
        status: 200,
        message: 'Counts fetched successfully',
        data: { totalCustomer, totalRestaurant },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching counts',
        errorStack: error,
        context: 'DashboardService - getCounts',
      });
    }
  }

  // ─────────────────────────────────────────────
  // 3. Restaurant-wise Sell
  // ─────────────────────────────────────────────
  async getRestaurantWiseSell() {
    try {
      const excludeCancelled = {
        status: { not: OrderStatus.CANCELLED },
      };

      const orderItems = await this.prisma.orderItem.findMany({
        where: { order: excludeCancelled },
        select: {
          orderId: true, // ✅ নতুন — distinct order count বের করার জন্য
          restaurantId: true,
          quantity: true,
          priceAtOrder: true,
          restaurant: { select: { name: true } },
        },
      });

      const restaurantSellMap = new Map<
        number,
        {
          restaurantName: string;
          totalSell: number;
          orderIds: Set<number>; // ✅ নতুন — unique order গুলো track করবে
        }
      >();

      for (const item of orderItems) {
        const lineTotal = item.quantity * Number(item.priceAtOrder);

        const existing = restaurantSellMap.get(item.restaurantId);
        if (existing) {
          existing.totalSell += lineTotal;
          existing.orderIds.add(item.orderId);
        } else {
          restaurantSellMap.set(item.restaurantId, {
            restaurantName: item.restaurant.name,
            totalSell: lineTotal,
            orderIds: new Set([item.orderId]),
          });
        }
      }

      const data = Array.from(restaurantSellMap.entries()).map(
        ([restaurantId, value]) => ({
          restaurantId,
          restaurantName: value.restaurantName,
          totalSell: value.totalSell,
          totalSellCount: value.orderIds.size, // ✅ নতুন — distinct order সংখ্যা
        }),
      );

      return {
        status: 200,
        message: 'Restaurant-wise sell fetched successfully',
        data,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching restaurant-wise sell',
        errorStack: error,
        context: 'DashboardService - getRestaurantWiseSell',
      });
    }
  }
}
