import { Global, Module } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ActionLogger } from 'utils/action-logger';
import { ErrorLogger } from 'utils/error-logger';
import { JwtSign } from 'utils/jwt-sign';
import { RedisRepository } from './redis/redis.repository';
import { RedisModule } from './redis/redis.module';
import { HttpModule } from '@nestjs/axios';
import { Decoder } from 'utils/decoder';
import { PermissionService } from '@app/permissions/permission.service';

@Global()
@Module({
  imports: [RedisModule, HttpModule],
  providers: [
    ActionLogger,
    ErrorLogger,
    JwtSign,
    JwtService,
    Decoder,
    RedisRepository,
    PermissionService,
  ],
  exports: [
    ActionLogger,
    ErrorLogger,
    JwtSign,
    JwtService,
    Decoder,
    RedisRepository,
    PermissionService,
  ],
})
export class SharedModule {}
