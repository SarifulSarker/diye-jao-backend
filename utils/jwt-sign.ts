import { JwtService } from '@nestjs/jwt';
import { uuid10 } from './uuid';
import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import { RedisRepository } from 'src/app/modules/redis/redis.repository';

@Injectable()
export class JwtSign {
  constructor(
    private jwt: JwtService,
    private config: ConfigService,
    private redisRepository: RedisRepository,
  ) {}

  async signToken(user: any) {
    const data = {
      ...user,
    };

    const token = await this.jwt.signAsync(data, {
      expiresIn: 24 * 60 * 60 * 1000,
      secret: this.config.get('JWT_SECRET'),
    });

    const tokenId = uuid10();

    await this.redisRepository.setWithExpiry(
      'USER-AUTH-TOKEN',
      tokenId,
      token,
      24 * 60 * 60 * 1000,
    );

    return {
      token,
      tokenId,
    };
  }

  async signRefreshToken(user: any) {
    const data = {
      ...user,
    };

    const refreshToken = await this.jwt.signAsync(data, {
      expiresIn: (24 * 60 * 60 * 1000) / 2,
      secret: this.config.get('JWT_SECRET'),
    });

    const refreshTokenId = uuid10();

    await this.redisRepository.setWithExpiry(
      'USER-REFRESH-TOKEN',
      refreshTokenId,
      refreshToken,
      (24 * 60 * 60 * 1000) / 2,
    );

    return {
      refreshToken,
      refreshTokenId,
    };
  }

  async generateToken(prefix: string, data: any, expiry: number) {
    const jwtOfData = await this.jwt.signAsync(data, {
      expiresIn: expiry,
      secret: this.config.get('JWT_SECRET'),
    });

    const tokenId = uuid10();

    await this.redisRepository.setWithExpiry(
      prefix,
      tokenId,
      jwtOfData,
      expiry,
    );

    return {
      tokenId,
    };
  }
}
