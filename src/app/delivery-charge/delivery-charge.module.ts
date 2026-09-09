import { Module } from '@nestjs/common';
import { DeliveryChargeController } from './delivery-charge.controller';
import { DeliveryChargeService } from './delivery-charge.service';

@Module({
  controllers: [DeliveryChargeController],
  providers: [DeliveryChargeService],
})
export class DeliveryChargeModule {}
