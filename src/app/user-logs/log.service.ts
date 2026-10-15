import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';

import { PrismaService } from '../modules/prisma/prisma.service';
@Injectable()
export class LogService {
  constructor(private prisma: PrismaService) {}

  async getUserLogs(
    query: any,
    referenceType: string,
    referenceId: string,
    action: string,
  ) {
    try {
      const page = query.page ? parseInt(query.page) - 1 : 0;
      const pageSize = query.pageSize ? parseInt(query.pageSize) : 10;

      let filter = {};

      if (query.search) {
        filter = {
          ...filter,
          description: { contains: query.search },
        };
      }

      if (referenceType) {
        filter = { ...filter, refereceType: referenceType };
      }

      if (referenceId) {
        filter = { ...filter, referenceId: parseInt(referenceId) };
      }

      if (action) {
        filter = { ...filter, action };
      }

      if (query.startDate && query.endDate) {
        filter = {
          ...filter,
          createdAt: {
            gte: dayjs(query.startDate).startOf('day'),
            lte: dayjs(query.endDate).endOf('day'),
          },
        };
      }
      // Get user logs
      const [total, userLogs] = await Promise.all([
        this.prisma.actionLogs.count({
          where: {
            ...filter,
          },
        }),
        await this.prisma.actionLogs.findMany({
          where: {
            ...filter,
          },
          include: {
            userInfo: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                roleInfo: {
                  select: {
                    role: true,
                    context: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'User logs fetched successfully',
        data: { total, userLogs },
      };
    } catch (error) {
      console.error(error);
    }
  }

  async getErrorLogs(query: any) {
    try {
      // Get error logs
      const page = query.page ? parseInt(query.page) - 1 : 0;
      const pageSize = query.pageSize ? parseInt(query.pageSize) : 10;

      let filter = {};

      if (query.search) {
        filter = {
          ...filter,
          OR: [
            {
              errorStack: { contains: query.search },
            },
            {
              errorMessage: { contains: query.search },
            },
          ],
        };
      }

      if (query.startDate && query.endDate) {
        filter = {
          ...filter,
          createdAt: {
            gte: dayjs(query.startDate).startOf('day'),
            lte: dayjs(query.endDate).endOf('day'),
          },
        };
      }
      const [total, errorLogs] = await Promise.all([
        this.prisma.errorLogs.count({ where: filter }),
        this.prisma.errorLogs.findMany({
          where: filter,
          orderBy: { createdAt: 'desc' },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Error logs fetched successfully',
        data: { total, errorLogs },
      };
    } catch (error) {
      console.error(error);
    }
  }
}
