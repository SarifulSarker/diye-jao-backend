import { Injectable } from '@nestjs/common';
import { PaymentStatus, Users } from '@prisma/client';
import { randomUUID } from 'crypto';

import { PrismaService } from '../modules/prisma/prisma.service';
import * as dayjs from 'dayjs';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto';
import { FirebaseAdminService } from '../../firebase/firebase-admin.service';
import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';
import { calculateFinalPrice } from 'utils/discount-price-calculate';
import { generateOrderNumber, getDayBoundaries } from 'utils/order-number';
// একবার DELIVERED/CANCELLED হয়ে গেলে আর কোথাও যাওয়া যাবে না
const TERMINAL_STATUSES = ['DELIVERED', 'CANCELLED'];

@Injectable()
export class OrderService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
    private readonly firebaseAdminService: FirebaseAdminService,
  ) {}

  async createOrder(dto: CreateOrderDto, issuer: Users) {
    try {
      // ─────────────────────────────────────────────
      // 1. Validate order items
      // ─────────────────────────────────────────────
      if (!dto.items || dto.items.length === 0) {
        return {
          status: 400,
          message: 'Order must contain at least one item',
        };
      }

      // ─────────────────────────────────────────────
      // 2. Get all menu item IDs
      // ─────────────────────────────────────────────
      const menuItemIds = dto.items.map((item) => item.menuItemId);

      // Remove duplicate IDs for DB query
      const uniqueMenuItemIds = [...new Set(menuItemIds)];

      const menuItems = await this.prisma.menuItem.findMany({
        where: {
          id: {
            in: uniqueMenuItemIds,
          },
        },
      });

      // ─────────────────────────────────────────────
      // 3. Check menu items exist
      // ─────────────────────────────────────────────
      if (menuItems.length !== uniqueMenuItemIds.length) {
        const foundIds = new Set(menuItems.map((item) => item.id));

        const missingIds = uniqueMenuItemIds.filter((id) => !foundIds.has(id));

        return {
          status: 404,
          message: 'One or more menu items not found',
          missingMenuItemIds: missingIds,
        };
      }

      // ─────────────────────────────────────────────
      // 4. Calculate subtotal
      //    Restaurant is automatically detected
      //    from each MenuItem
      // ─────────────────────────────────────────────
      let subtotal = 0;

      const orderItemsData = dto.items.map((item) => {
        const menuItem = menuItems.find((menu) => menu.id === item.menuItemId);

        if (!menuItem) {
          throw new Error(`Menu item ${item.menuItemId} not found`);
        }

        const price = calculateFinalPrice(
          Number(menuItem.price),
          menuItem.discountType,
          menuItem.discountValue ? Number(menuItem.discountValue) : null,
        );

        subtotal += price * item.quantity;

        return {
          menuItemId: item.menuItemId,

          // Restaurant automatically comes
          // from MenuItem
          restaurantId: menuItem.restaurantId,

          quantity: item.quantity,

          // Store actual price at order time
          priceAtOrder: price,
        };
      });

      // ─────────────────────────────────────────────
      // 5. Delivery fee & total
      // ─────────────────────────────────────────────
      const deliveryFee = dto.deliveryFee ?? 0;

      const total = subtotal + deliveryFee;

      // ─────────────────────────────────────────────
      // 6. Transaction
      // ─────────────────────────────────────────────
      const result = await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const { startOfDay, endOfDay } = getDayBoundaries(now);

        // এই customer এর all-time order count
        const userOrderCount = await tx.order.count({
          where: {
            customerId: issuer.id,
          },
        });

        // আজকের তারিখে overall (সব customer মিলিয়ে) order count
        const dailyOrderCount = await tx.order.count({
          where: {
            createdAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
        });

        const orderNumber = generateOrderNumber(
          userOrderCount + 1,
          dailyOrderCount + 1,
          now,
        );

        // ─────────────────────────────────────────
        // Create Order
        // ─────────────────────────────────────────
        const order = await tx.order.create({
          data: {
            orderNumber,

            deliveryAddress: dto.deliveryAddress,

            subtotal,
            deliveryFee,
            total,

            customerId: issuer.id,

            items: {
              create: orderItemsData,
            },
          },

          include: {
            items: {
              include: {
                menuItem: true,
                restaurant: true,
              },
            },
          },
        });

        await Promise.all(
          orderItemsData.map((item) =>
            tx.menuItem.update({
              where: { id: item.menuItemId },
              data: {
                totalOrderedCount: {
                  increment: item.quantity,
                },
              },
            }),
          ),
        );

        return {
          order,
        };
      });
      // ─────────────────────────────────────────────
      // 7. Action Log
      // ─────────────────────────────────────────────
      await this.actionLogger.logAction(
        {
          referenceId: result.order.id,
          refereceType: 'ORDER_MANAGEMENT',
          action: 'CREATE',
          context: 'OrderService - createOrder',
          description: `Order ${result.order.orderNumber} created by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );
      // ─────────────────────────────────────────────
      // 8. Notify Admins
      // ─────────────────────────────────────────────
      await this.notifyAdminsAboutNewOrder(result.order);
      // ─────────────────────────────────────────────
      // 9. Response
      // ─────────────────────────────────────────────
      return {
        status: 201,
        message: 'Order created successfully',
        data: result,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating order',
        errorStack: error,
        context: 'OrderService - createOrder',
      });
    }
  }

  async getAllOrders(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      let filter: any = {};

      if (query.search) {
        filter.customer = {
          phone: {
            contains: query.search,
          },
        };
      }

      if (query.status) {
        filter.status = query.status;
      }

      if (query.restaurantId) {
        filter.restaurantId = Number(query.restaurantId);
      }

      if (query.dateFrom || query.dateTo) {
        filter.createdAt = {};

        if (query.dateFrom && !query.dateTo) {
          // শুধু start date দিলে -> ওইদিনের order-ই দেখাবে
          filter.createdAt.gte = dayjs(query.dateFrom).startOf('day').toDate();
          filter.createdAt.lte = dayjs(query.dateFrom).endOf('day').toDate();
        } else {
          // start + end দুটোই থাকলে -> range
          if (query.dateFrom) {
            filter.createdAt.gte = dayjs(query.dateFrom)
              .startOf('day')
              .toDate();
          }
          if (query.dateTo) {
            filter.createdAt.lte = dayjs(query.dateTo).endOf('day').toDate();
          }
        }
      }
      const [total, orders] = await Promise.all([
        this.prisma.order.count({
          where: filter,
        }),

        this.prisma.order.findMany({
          where: filter,

          include: {
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },

            items: {
              include: {
                menuItem: true,

                restaurant: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },

          orderBy: {
            createdAt: 'desc',
          },

          skip: query.pageLess ? 0 : page * pageSize,

          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Orders fetched successfully',
        data: orders,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching orders',
        errorStack: error,
        context: 'OrderService - getAllOrders',
      });
    }
  }

  async getOrderByUuid(uuid: string, issuer: Users) {
    try {
      const order = await this.prisma.order.findFirst({
        where: { uuid },
        select: {
          id: true,
          uuid: true,
          orderNumber: true,
          status: true,
          deliveryAddress: true,
          subtotal: true,
          deliveryFee: true,
          total: true,
          createdAt: true,
          updatedAt: true,
          customerId: true,
          customer: {
            select: { id: true, name: true, phone: true },
          },
          restaurant: true,
          items: {
            include: { menuItem: true },
          },
          payment: true,
        },
      });

      if (!order) {
        return {
          status: 404,
          message: 'Order not found',
        };
      }

      // ✅ Ownership check — শুধু order-এর owner নিজেই এটা দেখতে পারবে
      // (পরে admin/staff role থাকলে এখানে সেই check-ও যোগ করা যাবে)
      if (order.customerId !== issuer.id) {
        return {
          status: 403,
          message: 'You are not authorized to view this order',
        };
      }

      return {
        status: 200,
        message: 'Order fetched successfully',
        data: order,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching order',
        errorStack: error,
        context: 'OrderService - getOrderByUuid',
      });
    }
  }

  async updateOrderStatus(
    uuid: string,
    dto: UpdateOrderStatusDto,
    issuer: Users,
  ) {
    try {
      const order = await this.prisma.order.findFirst({
        where: { uuid },
      });

      if (!order) {
        return {
          status: 404,
          message: 'Order not found',
        };
      }

      if (TERMINAL_STATUSES.includes(order.status)) {
        return {
          status: 400,
          message: `Order is already ${order.status.toLowerCase()} and cannot be changed further`,
        };
      }

      const updated = await this.prisma.order.update({
        where: { uuid },
        data: { status: dto.status },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'ORDER_MANAGEMENT',
          action: 'STATUS_CHANGE',
          context: 'OrderService - updateOrderStatus',
          description: `Order ${updated.orderNumber} status changed from ${order.status} to ${updated.status} by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Order status updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating order status',
        errorStack: error,
        context: 'OrderService - updateOrderStatus',
      });
    }
  }

  private async notifyAdminsAboutNewOrder(order: {
    id: number;
    orderNumber: string;
    total: unknown;
  }) {
    try {
      const registeredTokens = await this.prisma.adminPushToken.findMany({
        include: {
          user: { include: { roleInfo: true } },
        },
      });

      const adminTokens = registeredTokens.filter(
        (item) => item.user.roleInfo?.role === 'SUPER_ADMIN',
      );

      const tokens = [...new Set(adminTokens.map((item) => item.fcmToken))];

      if (tokens.length === 0) {
        console.warn(
          `[FCM] No SUPER_ADMIN tokens. Total tokens in DB: ${registeredTokens.length}`,
        );
        return;
      }

      const response =
        await this.firebaseAdminService.messaging.sendEachForMulticast({
          tokens,
          data: {
            title: 'Diye Jao - New Order!',
            body: `Order ${order.orderNumber} received. Total: ৳${Number(order.total).toFixed(2)}`,
            orderId: String(order.id),
            orderNumber: order.orderNumber,
            url: '/admin/orders',
          },
          webpush: {
            headers: {
              Urgency: 'high',
              TTL: '300',
            },
          },
        });

      const invalidTokens: string[] = [];

      response.responses.forEach((result, index) => {
        if (result.success) return;

        const code = result.error?.code;
        console.error(
          `[FCM] fail token=${tokens[index].slice(0, 15)}... code=${code}`,
        );

        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(tokens[index]);
        }
      });

      if (invalidTokens.length > 0) {
        await this.prisma.adminPushToken.deleteMany({
          where: { fcmToken: { in: invalidTokens } },
        });
      }

      console.log(
        `[FCM] Order ${order.orderNumber}: ${response.successCount} successful, ${response.failureCount} failed, ${tokens.length} token(s).`,
      );
    } catch (error) {
      console.error('[FCM] Failed to send order notification:', error);
    }
  }
}
