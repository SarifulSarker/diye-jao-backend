import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { Response } from 'express';
import { Users } from '@prisma/client';

import { UserService } from './user.service';

import {
  CreateUserDto,
  UpdatePasswordDto,
  UpdateProfileDto,
  UpdateUserDto,
} from './dto';

import { GetIssuer } from '@app/decorators';
import { Permissions } from '@app/decorators/permissions.decorator';
import { ModulePermissions, PermissionModules } from '@app/permissions';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImageFileValidator } from 'utils/file-validator';
import { memoryStorage } from 'multer';

const imageUploadConfig = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
};
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  // =========================
  // Customer own profile
  // =========================

  @Put('profile')
  @UseInterceptors(FileInterceptor('image', imageUploadConfig))
  async updateProfile(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UpdateProfileDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    if (file) {
      const validator = new ImageFileValidator();

      const validation = await validator.isValid(file);

      if (!validation.isValid) {
        return res.status(400).send({
          message: `${validation.message} - ${validation.file}`,
        });
      }
    }

    const result = await this.userService.updateProfile(dto, issuer, file);

    return res.status(result.status).send(result);
  }

  // =========================
  // Admin user management
  // =========================

  @Permissions({
    permissionModule: PermissionModules.USER,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  async create(
    @Body() dto: CreateUserDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.userService.createUser(dto, issuer);

    return res.status(result.status).send(result);
  }

  @Get()
  async getUsers(@Query() query: any, @Res() res: Response) {
    const result = await this.userService.getAllUsers(query);

    return res.status(result.status).send(result);
  }

  @Get(':uuid')
  async getUserByUuid(@Param('uuid') uuid: string, @Res() res: Response) {
    const result = await this.userService.getUserByUuid(uuid);

    return res.status(result.status).send(result);
  }

  @Put(':uuid')
  async update(
    @Param('uuid') uuid: string,
    @Body() dto: UpdateUserDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.userService.updateUser(uuid, dto, issuer);

    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.USER,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':uuid')
  async toggleStatus(
    @Param('uuid') uuid: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.userService.toggleUserStatus(uuid, issuer);

    return res.status(result.status).send(result);
  }

  /// password change by user
  @Put('me/password')
  async updateMyPassword(
    @Body() dto: UpdatePasswordDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.userService.updateMyPassword(dto, issuer);

    return res.status(result.status).send(result);
  }

  // dashboard stats
  @Get('profile/stats')
  async getProfileStats(@GetIssuer() issuer: Users, @Res() res: Response) {
    const result = await this.userService.getDashboardStats(issuer.id);
    return res.status(200).send({ data: result });
  }

  @Get('profile/orders')
  async getMyOrders(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('status') status: string,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.userService.getMyOrders(
      issuer.id,
      Number(page),
      Number(limit),
      status,
    );
    return res.status(200).send({ data: result });
  }
}
