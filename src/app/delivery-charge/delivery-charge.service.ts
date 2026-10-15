import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';
import { CreateDeliveryChargeDto, UpdateDeliveryChargeDto } from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';

@Injectable()
export class DeliveryChargeService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createDeliveryCharge(dto: CreateDeliveryChargeDto, issuer: Users) {
    try {
      const existingCharge = await this.prisma.deliveryCharge.findFirst({
        where: { areaName: dto.areaName },
      });

      if (existingCharge) {
        return {
          status: 400,
          message: 'Delivery charge for this area already exists',
        };
      }

      const deliveryCharge = await this.prisma.deliveryCharge.create({
        data: {
          areaName: dto.areaName,
          charge: dto.charge,
          isActive: dto.isActive ?? true,
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: deliveryCharge.id,
          refereceType: 'DELIVERY_CHARGE_MANAGEMENT',
          action: 'CREATE',
          context: 'DeliveryChargeService - createDeliveryCharge',
          description: `Delivery charge of ${deliveryCharge.charge} for area ${deliveryCharge.areaName} created by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'Delivery charge created successfully',
        data: deliveryCharge,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating delivery charge',
        errorStack: error,
        context: 'DeliveryChargeService - createDeliveryCharge',
      });
    }
  }

  async getAllDeliveryCharges(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 100;

      let filter: any = {};

      if (query.search) {
        filter.areaName = { contains: query.search, mode: 'insensitive' };
      }

      if (query.isActive !== undefined) {
        filter.isActive = query.isActive === 'true';
      }

      const [total, deliveryCharges] = await Promise.all([
        this.prisma.deliveryCharge.count({ where: filter }),
        this.prisma.deliveryCharge.findMany({
          where: filter,
          orderBy: { createdAt: 'desc' },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Delivery charges fetched successfully',
        data: deliveryCharges,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching delivery charges',
        errorStack: error,
        context: 'DeliveryChargeService - getAllDeliveryCharges',
      });
    }
  }

  async getDeliveryChargeById(uuid: string) {
    try {
      const deliveryCharge = await this.prisma.deliveryCharge.findFirst({
        where: { uuid }, // ✅ Number() বাদ — uuid string ই থাকবে
      });

      if (!deliveryCharge) {
        return {
          status: 404,
          message: 'Delivery charge not found',
        };
      }

      return {
        status: 200,
        message: 'Delivery charge fetched successfully',
        data: deliveryCharge,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching delivery charge',
        errorStack: error,
        context: 'DeliveryChargeService - getDeliveryChargeById',
      });
    }
  }

  async updateDeliveryCharge(
    uuid: string,
    dto: UpdateDeliveryChargeDto,
    issuer: Users,
  ) {
    try {
      const deliveryCharge = await this.prisma.deliveryCharge.findFirst({
        where: { uuid }, // ✅
      });

      if (!deliveryCharge) {
        return {
          status: 404,
          message: 'Delivery charge not found',
        };
      }

      if (dto.areaName && dto.areaName !== deliveryCharge.areaName) {
        const existingCharge = await this.prisma.deliveryCharge.findFirst({
          where: {
            areaName: dto.areaName,
            NOT: { uuid }, // ✅
          },
        });

        if (existingCharge) {
          return {
            status: 400,
            message: 'Delivery charge for this area already exists',
          };
        }
      }

      const updated = await this.prisma.deliveryCharge.update({
        where: { uuid }, // ✅
        data: { ...dto },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'DELIVERY_CHARGE_MANAGEMENT',
          action: 'UPDATE',
          context: 'DeliveryChargeService - updateDeliveryCharge',
          description: `Delivery charge for ${updated.areaName} updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Delivery charge updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating delivery charge',
        errorStack: error,
        context: 'DeliveryChargeService - updateDeliveryCharge',
      });
    }
  }

  async deleteDeliveryCharge(uuid: string, issuer: Users) {
    try {
      const deliveryCharge = await this.prisma.deliveryCharge.findFirst({
        where: { uuid }, // ✅
      });

      if (!deliveryCharge) {
        return {
          status: 404,
          message: 'Delivery charge not found',
        };
      }

      const updated = await this.prisma.deliveryCharge.update({
        where: { uuid }, // ✅
        data: { isActive: !deliveryCharge.isActive },
      });

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'DELIVERY_CHARGE_MANAGEMENT',
          action: 'STATUS_CHANGE',
          context: 'DeliveryChargeService - toggleDeliveryChargeStatus',
          description: `Delivery charge for ${updated.areaName} ${updated.isActive ? 'activated' : 'deactivated'} by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: `Delivery charge marked as ${updated.isActive ? 'active' : 'inactive'}`,
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error changing delivery charge status',
        errorStack: error,
        context: 'DeliveryChargeService - toggleDeliveryChargeStatus',
      });
    }
  }
}
