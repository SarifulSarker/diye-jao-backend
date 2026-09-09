import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { BulkSmsService } from './bulk-sms.service';

@Module({
  imports: [],
  controllers: [AuthController],
  providers: [AuthService ,BulkSmsService],
  exports: [
    BulkSmsService,
  ],
})
export class AuthModule {}
