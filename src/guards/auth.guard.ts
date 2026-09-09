import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from 'src/decorators';
import { PrismaService } from '../app/modules/prisma/prisma.service';
import { RedisRepository } from '../app/modules/redis/redis.repository';
import { Decoder } from '../../utils/decoder';
import { JwtSign } from '../../utils/jwt-sign';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private redisRepository: RedisRepository,
    private decoder: Decoder,
    private jwtSign: JwtSign,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    const token = request.headers['authorization']?.split(' ')[1];
    const refreshToken = request.headers['x-refresh-token'];

    if (!token || !refreshToken) {
      throw new HttpException(`You don't have permission to access here`, 400);
    }

    try {
      const jwtToken = await this.redisRepository.get('USER-AUTH-TOKEN', token);
      const jwtRefreshToken = await this.redisRepository.get(
        'USER-REFRESH-TOKEN',
        refreshToken,
      );

      const decoded = await this.decoder.decodeToken(jwtToken);
      const decodedRefresh = await this.decoder.decodeToken(jwtRefreshToken);

      if (!decoded.isValid) {
        throw new HttpException(
          `You don't have permission to access here`,
          400,
        );
      }

      if (!decodedRefresh.isValid) {
        const { refreshTokenId } = await this.jwtSign.signRefreshToken(
          decoded.decoded,
        );
        response.setHeader('x-refresh-token', refreshTokenId);
      }

      request.user = decoded.decoded;

      const users = await this.prisma.users.findUnique({
        where: {
          id: decoded.decoded.id,
        },
        select: {
          roleInfo: true,
        },
      });

      request.user.roleInfo = users.roleInfo;
    } catch (error) {
      if (error.response && error.status) {
        throw new HttpException(`${error.response}`, error.status);
      } else {
        throw new HttpException(
          `You don't have permission to access here`,
          401,
        );
      }
    }

    return true;
  }
}
