import { Injectable } from '@nestjs/common';
import { Users } from '@prisma/client';

import { PrismaService } from '../modules/prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto';

import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';

const MAX_CATEGORY_DEPTH = 2; // root (level 1) → subcategory (level 2)

@Injectable()
export class CategoryService {
  constructor(
    private prisma: PrismaService,
    private actionLogger: ActionLogger,
    private errorLogger: ErrorLogger,
  ) {}

  async createCategory(dto: CreateCategoryDto, issuer: Users) {
    try {
      let parent = null;

      if (dto.parentId) {
        parent = await this.prisma.category.findUnique({
          where: { id: dto.parentId },
        });

        if (!parent) {
          return {
            status: 404,
            message: 'Parent category not found',
          };
        }

        // parent এর নিজেরও parent থাকলে, মানে সে ইতিমধ্যে level 2 তে — এর নিচে আর নতুন level খোলা যাবে না
        if (parent.parentId !== null) {
          return {
            status: 400,
            message: `Maximum category depth (${MAX_CATEGORY_DEPTH} levels) reached`,
          };
        }
      }

      const existingCategory = await this.prisma.category.findFirst({
        where: {
          name: dto.name,
          parentId: dto.parentId ?? null,
        },
      });

      if (existingCategory) {
        return {
          status: 400,
          message: parent
            ? `Category already exists under ${parent.name}`
            : 'Category already exists',
        };
      }

      const category = await this.prisma.category.create({
        data: {
          name: dto.name,
          parentId: dto.parentId ?? null,
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: category.id,
          refereceType: 'CATEGORY_MANAGEMENT',
          action: 'CREATE',
          context: 'CategoryService - createCategory',
          description: parent
            ? `Subcategory ${category.name} created under ${parent.name} by ${issuer.name}`
            : `Category ${category.name} created by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 201,
        message: 'Category created successfully',
        data: category,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error creating category',
        errorStack: error,
        context: 'CategoryService - createCategory',
      });
    }
  }

  async getAllCategories(query: any) {
    try {
      const page = query.page ? Number(query.page) - 1 : 0;
      const pageSize = query.pageSize ? Number(query.pageSize) : 10;

      let filter: any = {};

      if (query.search) {
        filter.name = {
          contains: query.search,
          mode: 'insensitive',
        };
      }

      // parentId=null query দিলে শুধু root category (top-level) আসবে
      // parentId=<id> দিলে সেই category এর subcategory গুলো আসবে
      if (query.parentId !== undefined) {
        if (query.parentId === 'null') {
          filter.parentId = null; // শুধু root category
        } else if (query.parentId === 'notnull') {
          filter.parentId = { not: null }; // সব subcategory
        } else {
          filter.parentId = Number(query.parentId); // নির্দিষ্ট parent এর subcategory
        }
      }

      const [total, categories] = await Promise.all([
        this.prisma.category.count({
          where: filter,
        }),
        this.prisma.category.findMany({
          where: filter,
          include: {
            parent: true,
            children: true,
          },
          orderBy: {
            id: 'desc',
          },
          skip: query.pageLess ? 0 : page * pageSize,
          take: query.pageLess ? undefined : pageSize,
        }),
      ]);

      return {
        status: 200,
        message: 'Categories fetched successfully',
        data: categories,
        meta: {
          total,
          page: page + 1,
          pageSize,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching categories',
        errorStack: error,
        context: 'CategoryService - getAllCategories',
      });
    }
  }

  async getCategoryById(uuid: string) {
    try {
      const category = await this.prisma.category.findFirst({
        where: {
          uuid, // ✅ id না, uuid দিয়ে খোঁজা
        },
        include: {
          parent: true,
          children: true,
          menuItems: true,
        },
      });

      if (!category) {
        return {
          status: 404,
          message: 'Category not found',
        };
      }

      return {
        status: 200,
        message: 'Category fetched successfully',
        data: category,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error fetching category',
        errorStack: error,
        context: 'CategoryService - getCategoryById',
      });
    }
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, issuer: Users) {
    try {
      const category = await this.prisma.category.findFirst({
        where: {
          id: Number(id),
        },
      });

      if (!category) {
        return {
          status: 404,
          message: 'Category not found',
        };
      }

      // নিজেকে নিজের parent বানানো ঠেকানো (infinite loop প্রতিরোধ)
      if (dto.parentId === Number(id)) {
        return {
          status: 400,
          message: 'A category cannot be its own parent',
        };
      }

      if (dto.parentId) {
        const parent = await this.prisma.category.findUnique({
          where: { id: dto.parentId },
        });

        if (!parent) {
          return {
            status: 404,
            message: 'Parent category not found',
          };
        }

        if (parent.parentId !== null) {
          return {
            status: 400,
            message: `Maximum category depth (${MAX_CATEGORY_DEPTH} levels) reached`,
          };
        }

        // যেই category-র নিজের children আছে (মানে সে নিজেই একটা parent), সেটাকে অন্য কারো child বানানো যাবে না
        const hasChildren = await this.prisma.category.findFirst({
          where: { parentId: Number(id) },
        });

        if (hasChildren) {
          return {
            status: 400,
            message:
              'This category has subcategories and cannot become a subcategory itself',
          };
        }
      }

      const targetParentId =
        dto.parentId !== undefined ? dto.parentId : category.parentId;
      const targetName = dto.name || category.name;

      if (dto.name || dto.parentId !== undefined) {
        const existingCategory = await this.prisma.category.findFirst({
          where: {
            name: targetName,
            parentId: targetParentId ?? null,
            NOT: {
              id: Number(id),
            },
          },
        });

        if (existingCategory) {
          return {
            status: 400,
            message: 'Category name already exists under this parent',
          };
        }
      }

      const updated = await this.prisma.category.update({
        where: {
          id: Number(id),
        },
        data: {
          ...dto,
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: Number(id),
          refereceType: 'CATEGORY_MANAGEMENT',
          action: 'UPDATE',
          context: 'CategoryService - updateCategory',
          description: `Category ${updated.name} updated by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Category updated successfully',
        data: updated,
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error updating category',
        errorStack: error,
        context: 'CategoryService - updateCategory',
      });
    }
  }

  async deleteCategory(id: string, issuer: Users) {
    try {
      const category = await this.prisma.category.findFirst({
        where: {
          id: Number(id),
        },
        include: {
          children: true,
          menuItems: true,
        },
      });

      if (!category) {
        return {
          status: 404,
          message: 'Category not found',
        };
      }

      // subcategory থাকলে delete করা যাবে না — আগে subcategory গুলো move/delete করতে হবে
      if (category.children.length > 0) {
        return {
          status: 400,
          message: 'Cannot delete a category that has subcategories',
        };
      }

      // MenuItem attached থাকলেও delete করা যাবে না
      if (category.menuItems.length > 0) {
        return {
          status: 400,
          message: 'Cannot delete a category that has menu items assigned',
        };
      }

      await this.prisma.category.delete({
        where: {
          id: Number(id),
        },
      });

      await this.actionLogger.logAction(
        {
          referenceId: Number(id),
          refereceType: 'CATEGORY_MANAGEMENT',
          action: 'DELETE',
          context: 'CategoryService - deleteCategory',
          description: `Category ${category.name} deleted by ${issuer.name}`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Category deleted successfully',
      };
    } catch (error) {
      return await this.errorLogger.errorlogger({
        errorMessage: 'Error deleting category',
        errorStack: error,
        context: 'CategoryService - deleteCategory',
      });
    }
  }
}
