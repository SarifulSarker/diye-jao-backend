// offer.controller.ts
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { Users } from '@prisma/client';
import { OfferService } from './offer.service';
import { CreateOfferDto, UpdateOfferDto } from './dto/offer.dto';
import { GetIssuer, PublicRoute } from '@app/decorators';
import { ImageFileValidator } from 'utils/file-validator';
import { Permissions } from '@app/decorators/permissions.decorator';

import { ModulePermissions, PermissionModules } from '@app/permissions';

const imageUploadConfig = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
};

@Controller('offers')
export class OfferController {
  constructor(private readonly offerService: OfferService) {}

  @PublicRoute()
  @Get('active')
  async getActiveOffer(@Res() res: Response) {
    const result = await this.offerService.getActiveOffer();
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.READ],
  })
  @Get()
  async getAllOffers(@Query() query: any, @Res() res: Response) {
    const result = await this.offerService.getAllOffers(query);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.CREATE],
  })
  @Post()
  @UseInterceptors(FileInterceptor('image', imageUploadConfig))
  async createOffer(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: CreateOfferDto,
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
    const result = await this.offerService.createOffer(dto, issuer, file);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':id')
  @UseInterceptors(FileInterceptor('image', imageUploadConfig))
  async updateOffer(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UpdateOfferDto,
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
    const result = await this.offerService.updateOffer(id, dto, issuer, file);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':id/activate')
  async activateOffer(
    @Param('id', ParseIntPipe) id: number,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.offerService.activateOffer(id, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.UPDATE],
  })
  @Put(':id/deactivate')
  async deactivateOffer(
    @Param('id', ParseIntPipe) id: number,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.offerService.deactivateOffer(id, issuer);
    return res.status(result.status).send(result);
  }

  @Permissions({
    permissionModule: PermissionModules.OFFER,
    permissions: [ModulePermissions.DELETE],
  })
  @Delete(':id')
  async deleteOffer(
    @Param('id', ParseIntPipe) id: number,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.offerService.deleteOffer(id, issuer);
    return res.status(result.status).send(result);
  }
}
