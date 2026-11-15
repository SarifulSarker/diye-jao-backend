import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './app/auth/auth.module';
import { UserModule } from './app/user/user.module';
import { PrismaModule } from './app/modules/prisma/prisma.module';
import { SharedModule } from './app/modules/shared.module';
import { AuthGuard } from './guards/auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { RestaurantModule } from './app/restaurant/restaurant.module';
import { CategoryModule } from './app/category/category.module';
import { MenuItemModule } from './app/menu-item/menu-item.module';
import { DeliveryChargeModule } from './app/delivery-charge/delivery-charge.module';
import { OrderModule } from './app/order/order.module';
import { RoleModule } from './app/role/role.module';
import { OfferModule } from './app/offer/offer.module';
import { DashboardModule } from './app/dashboard/dashboard.module';
import { LogModule } from './app/user-logs/log.module';
import { FirebaseAdminModule } from './firebase/firebase-admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    SharedModule,
    AuthModule,
    UserModule,
    RestaurantModule,
    CategoryModule,
    MenuItemModule,
    DeliveryChargeModule,
    OrderModule,
    RoleModule,
    OfferModule,
    DashboardModule,
    LogModule,
    FirebaseAdminModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
