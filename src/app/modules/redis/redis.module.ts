import { Module } from '@nestjs/common';
import { Redis } from 'ioredis';
import { RedisRepository } from './redis.repository';
import { ConfigService } from '@nestjs/config';

@Module({
  providers: [
    {
      provide: 'RedisClient',
      useFactory: (config: ConfigService) => {
        const redisClient = new Redis({
          host: config.get('REDIS_HOST'),
          port: config.get('REDIS_PORT'),
          password: config.get('REDIS_PASS'),
        });

        redisClient.on('error', (e) => {
          console.error(`Redis connection failed: ${e}`);
        });

        redisClient.on('connect', function () {
          console.log('Connected to the Redis Server');
        });

        redisClient.on('ready', async function () {
          console.log('Redis Instance is Ready!');
        });

        return redisClient;
      },
      inject: [ConfigService],
    },
    RedisRepository,
  ],
  exports: [RedisRepository, 'RedisClient'],
})
export class RedisModule {}
