// offer.service.ts
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../modules/prisma/prisma.service';
import { CreateOfferDto, UpdateOfferDto } from './dto/offer.dto';

import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from 'utils/cloudinary-upload';

import { Users } from '@prisma/client';
import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';

@Injectable()
export class OfferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errorLogger: ErrorLogger,
    private readonly actionLogger: ActionLogger,
  ) {}

  // ── Create ────────────────────────────────────────────
  async createOffer(
    dto: CreateOfferDto,
    issuer: Users,
    file?: Express.Multer.File,
  ) {
    try {
      let menuItem = null;

      // ✅ menuItemId দিলে তখনই validate/link করবে, না দিলে pure promotion হিসেবে তৈরি হবে
      if (dto.menuItemId) {
        menuItem = await this.prisma.menuItem.findUnique({
          where: { id: dto.menuItemId },
        });

        if (!menuItem) {
          return { status: 404, message: 'Menu item not found' };
        }

        const existingOffer = await this.prisma.offer.findUnique({
          where: { menuItemId: dto.menuItemId },
        });

        if (existingOffer) {
          return {
            status: 400,
            message: 'এই item-এর জন্য ইতিমধ্যে একটা offer আছে। সেটা edit করুন।',
          };
        }
      }

      let imageUrl: string | undefined;
      if (file) {
        imageUrl = await uploadToCloudinary(file.buffer, 'diye-jao/offers');
      }

      const offer = await this.prisma.offer.create({
        data: {
          title: dto.title,
          description: dto.description,
          imageUrl,
          menuItemId: dto.menuItemId ?? null,
          startDate: dto.startDate ? new Date(dto.startDate) : null,
          endDate: dto.endDate ? new Date(dto.endDate) : null,
        },
        include: { menuItem: true },
      });

      // ✅ শুধু menuItem থাকলেই featured flag সেট হবে
      if (dto.menuItemId) {
        await this.prisma.menuItem.update({
          where: { id: dto.menuItemId },
          data: { isFeatured: true },
        });
      }

      await this.actionLogger.logAction(
        {
          referenceId: offer.id,
          refereceType: 'OFFER_MANAGEMENT',
          action: 'CREATE',
          context: 'OfferService - createOffer',
          description: `Offer "${offer.title}" created${
            menuItem
              ? ` for menu item "${menuItem.name}"`
              : ' (promotional, no item)'
          } by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'Offer created successfully',
        data: offer,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating offer',
        errorStack: error,
        context: 'OfferService - createOffer',
      });
    }
  }

  // ── Get Active ────────────────────────────────────────
  async getActiveOffer() {
    try {
      const offer = await this.prisma.offer.findFirst({
        where: { isActive: true },
        include: {
          menuItem: {
            select: {
              id: true,
              uuid: true,
              name: true,
              price: true,
              discountType: true,
              discountValue: true,
              imageUrl: true,
              isAvailable: true,
            },
          },
        },
      });

      return {
        status: 200,
        message: 'Active offer fetched successfully',
        data: offer ?? null,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching active offer',
        errorStack: error,
        context: 'OfferService - getActiveOffer',
      });
    }
  }

  // ── Get All ───────────────────────────────────────────
  async getAllOffers(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      const [total, offers] = await Promise.all([
        this.prisma.offer.count(),
        this.prisma.offer.findMany({
          include: {
            menuItem: {
              select: {
                id: true,
                uuid: true,
                name: true,
                price: true,
                imageUrl: true,
                isAvailable: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: page * pageSize,
          take: pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Offers fetched successfully',
        data: offers,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching offers',
        errorStack: error,
        context: 'OfferService - getAllOffers',
      });
    }
  }

  // ── Update ────────────────────────────────────────────
  async updateOffer(
    id: number,
    dto: UpdateOfferDto,
    issuer: Users,
    file?: Express.Multer.File,
  ) {
    try {
      const offer = await this.prisma.offer.findUnique({ where: { id } });

      if (!offer) {
        return { status: 404, message: 'Offer not found' };
      }

      // যদি admin অন্য একটা MenuItem-এ swap করতে চায়
      if (dto.menuItemId !== undefined && dto.menuItemId !== offer.menuItemId) {
        const newMenuItem = await this.prisma.menuItem.findUnique({
          where: { id: dto.menuItemId },
        });

        if (!newMenuItem) {
          return { status: 404, message: 'Menu item not found' };
        }

        const conflictingOffer = await this.prisma.offer.findUnique({
          where: { menuItemId: dto.menuItemId },
        });

        if (conflictingOffer) {
          return {
            status: 400,
            message: 'এই item-এর জন্য ইতিমধ্যে একটা offer আছে।',
          };
        }
      }

      let imageUrl: string | undefined;

      if (file) {
        imageUrl = await uploadToCloudinary(file.buffer, 'diye-jao/offers');
      }

      const updated = await this.prisma.offer.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.menuItemId !== undefined && { menuItemId: dto.menuItemId }),
          ...(dto.startDate !== undefined && {
            startDate: new Date(dto.startDate),
          }),
          ...(dto.endDate !== undefined && { endDate: new Date(dto.endDate) }),
          ...(imageUrl !== undefined && { imageUrl }),
        },
        include: { menuItem: true },
      });

      // MenuItem swap হলে featured flag ঠিকভাবে move করা হচ্ছে
      if (dto.menuItemId !== undefined && dto.menuItemId !== offer.menuItemId) {
        await this.prisma.menuItem.update({
          where: { id: offer.menuItemId },
          data: { isFeatured: false },
        });

        await this.prisma.menuItem.update({
          where: { id: dto.menuItemId },
          data: { isFeatured: true },
        });
      }

      // New image save হলে old image delete
      if (file && offer.imageUrl) {
        try {
          await deleteFromCloudinary(offer.imageUrl);
        } catch (error) {
          console.error('Failed to delete old offer image:', error);
        }
      }

      await this.actionLogger.logAction(
        {
          referenceId: updated.id,
          refereceType: 'OFFER_MANAGEMENT',
          action: 'UPDATE',
          context: 'OfferService - updateOffer',
          description: `Offer "${updated.title}" updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Offer updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating offer',
        errorStack: error,
        context: 'OfferService - updateOffer',
      });
    }
  }

  // ── Activate ──────────────────────────────────────────
  async activateOffer(id: number, issuer: Users) {
    try {
      const offer = await this.prisma.offer.findUnique({ where: { id } });

      if (!offer) {
        return { status: 404, message: 'Offer not found' };
      }

      await this.prisma.$transaction([
        this.prisma.offer.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        }),
        this.prisma.offer.update({
          where: { id },
          data: { isActive: true },
        }),
      ]);

      await this.actionLogger.logAction(
        {
          referenceId: offer.id,
          refereceType: 'OFFER_MANAGEMENT',
          action: 'ACTIVATE',
          context: 'OfferService - activateOffer',
          description: `Offer "${offer.title}" activated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Offer activated successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error activating offer',
        errorStack: error,
        context: 'OfferService - activateOffer',
      });
    }
  }

  // ── Deactivate ────────────────────────────────────────
  async deactivateOffer(id: number, issuer: Users) {
    try {
      const offer = await this.prisma.offer.findUnique({ where: { id } });

      if (!offer) {
        return { status: 404, message: 'Offer not found' };
      }

      await this.prisma.offer.update({
        where: { id },
        data: { isActive: false }, // ✅ আসল fix — Offer টেবিল আপডেট
      });

      if (offer.menuItemId) {
        await this.prisma.menuItem.update({
          where: { id: offer.menuItemId },
          data: { isFeatured: false },
        });
      }
      // ✅ duplicate ব্লকটা বাদ দিলাম — একবারই যথেষ্ট,
      // আর menuItemId null হলে আগেরটা crash করতো

      await this.actionLogger.logAction(
        {
          referenceId: offer.id,
          refereceType: 'OFFER_MANAGEMENT',
          action: 'DEACTIVATE',
          context: 'OfferService - deactivateOffer',
          description: `Offer "${offer.title}" deactivated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Offer deactivated successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deactivating offer',
        errorStack: error,
        context: 'OfferService - deactivateOffer',
      });
    }
  }

  // ── Delete ────────────────────────────────────────────
  async deleteOffer(id: number, issuer: Users) {
    try {
      const offer = await this.prisma.offer.findUnique({ where: { id } });

      if (!offer) {
        return { status: 404, message: 'Offer not found' };
      }

      if (offer.isActive) {
        return {
          status: 400,
          message: 'Active offer delete করা যাবে না। আগে deactivate করুন।',
        };
      }

      // Image delete
      if (offer.imageUrl) {
        try {
          await deleteFromCloudinary(offer.imageUrl);
        } catch (error) {
          console.error('Failed to delete offer image:', error);
        }
      }

      // Offer delete হলে MenuItem-এর featured status-ও বন্ধ করে দেওয়া হচ্ছে
      // deactivateOffer-এ
      if (offer.menuItemId) {
        await this.prisma.menuItem.update({
          where: { id: offer.menuItemId },
          data: { isFeatured: false },
        });
      }

      await this.prisma.offer.delete({ where: { id } });

      await this.actionLogger.logAction(
        {
          referenceId: offer.id,
          refereceType: 'OFFER_MANAGEMENT',
          action: 'DELETE',
          context: 'OfferService - deleteOffer',
          description: `Offer "${offer.title}" deleted by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Offer deleted successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deleting offer',
        errorStack: error,
        context: 'OfferService - deleteOffer',
      });
    }
  }
}
