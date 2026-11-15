import { BadRequestException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../modules/prisma/prisma.service';
import {
  CreateUserDto,
  LoginDto,
  RegisterPushTokenDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import { ErrorLogger } from 'utils/error-logger';
import { JwtSign } from 'utils/jwt-sign';
import { ActionLogger } from 'utils/action-logger';
import { Users } from '@prisma/client';
import { RedisRepository } from '../modules/redis/redis.repository';
import { BulkSmsService } from './bulk-sms.service';
import { generateOtp } from 'utils/otp.util';
@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private readonly redisRepository: RedisRepository,
    private readonly jwtSign: JwtSign,
    private errorlogger: ErrorLogger,
    private actionlogger: ActionLogger,
    private readonly bulkSmsService: BulkSmsService,
  ) {}

  async signUp(createUserDto: CreateUserDto) {
    try {
      const { name, phone, password } = createUserDto;

      const phoneExists = await this.prisma.users.findUnique({
        where: { phone },
      });

      if (phoneExists) {
        throw new BadRequestException('Phone already exists');
      }

      // ✅ Real OTP generate
      const otp = generateOtp();

      const hashedPassword = await bcrypt.hash(password, 10);

      const signupData = JSON.stringify({
        name,
        phone,
        password: hashedPassword,
        otp,
      });

      await this.redisRepository.setWithExpiry(
        'signup_otp',
        phone,
        signupData,
        300,
      );

      // ✅ SMS পাঠাও
      await this.bulkSmsService.sendOtp(phone, otp);

      return {
        success: true,
        message: 'OTP sent successfully',
        data: { phone },
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'An error occurred while signing up',
        errorStack: error,
        context: 'AuthService - signUp',
      });
    }
  }
  async verifySignupOtp(phone: string, otp: string) {
    try {
      const signupData = await this.redisRepository.get('signup_otp', phone);

      if (!signupData) {
        return {
          success: false,
          message: 'OTP expired or registration request not found',
        };
      }

      const data = JSON.parse(signupData);

      if (data.otp !== otp) {
        return {
          success: false,
          message: 'Invalid OTP',
        };
      }

      const phoneExists = await this.prisma.users.findUnique({
        where: { phone },
      });

      if (phoneExists) {
        await this.redisRepository.delete('signup_otp', phone);
        return {
          success: false,
          message: 'Phone already exists',
        };
      }

      const user = await this.prisma.users.create({
        data: {
          name: data.name,
          phone: data.phone,
          password: data.password,
        },
      });

      await this.redisRepository.delete('signup_otp', phone);

      const { password: _, ...result } = user;

      return {
        success: true,
        message: 'Registration successful',
        data: result,
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'An error occurred while verifying signup OTP',
        errorStack: error,
        context: 'AuthService - verifySignupOtp',
      });
    }
  }
  async login(dto: LoginDto, skipPassCheck: boolean = false) {
    try {
      const user = await this.prisma.users.findFirst({
        where: {
          phone: dto.phone,
        },
        include: {
          roleInfo: true,
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found with provided credentials',
        };
      }

      const match = skipPassCheck
        ? true
        : await bcrypt.compare(dto.password, user.password);

      if (!match && !skipPassCheck) {
        return {
          status: 403,
          message: 'Your password is incorrect',
        };
      }
      if (dto.fcmToken && dto.deviceId) {
        await this.prisma.adminPushToken.upsert({
          where: {
            userId_deviceId: {
              userId: user.id,
              deviceId: dto.deviceId,
            },
          },
          create: {
            userId: user.id,
            deviceId: dto.deviceId,
            fcmToken: dto.fcmToken,
            platform: dto.platform || 'Web',
          },
          update: {
            fcmToken: dto.fcmToken,
            platform: dto.platform || 'Web',
          },
        });
      }
      const { tokenId } = await this.jwtSign.signToken(user);
      const { refreshTokenId } = await this.jwtSign.signRefreshToken(user);

      await this.actionlogger.logAction(
        {
          referenceId: null,
          refereceType: 'AUTH_MANAGEMENT',
          action: 'LOGIN',
          context: 'Auth Service - login',
          description: `${user.name} logged in`,
          additionalInfo: null,
        },
        user.id,
      );

      return {
        status: 200,
        message: 'Login successful',
        data: {
          user,
          tokenId,
          refreshTokenId,
        },
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'An error occurred while logging in',
        errorStack: error,
        context: 'AuthService - login',
      });
    }
  }

  async logout({
    token,
    refreshToken,
    deviceId,
    issuer,
  }: {
    token: string;
    refreshToken: string;
    deviceId?: string;
    issuer: Users;
  }) {
    try {
      await this.redisRepository.delete('USER-AUTH-TOKEN', token);
      await this.redisRepository.delete('USER-REFRESH-TOKEN', refreshToken);

      if (deviceId) {
        await this.prisma.adminPushToken.deleteMany({
          where: {
            userId: issuer.id,
            deviceId,
          },
        });
      }

      await this.actionlogger.logAction(
        {
          referenceId: null,
          refereceType: 'AUTH_MANAGEMENT',
          action: 'LOGOUT',
          context: 'Auth Service - logout',
          description: `${issuer.name} logged out`,
          additionalInfo: null,
        },
        issuer.id,
      );

      return {
        status: 200,
        message: 'Logout successful',
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'An error occurred while logging out',
        errorStack: error,
        context: 'AuthService - logout',
      });
    }
  }

  // ─────────────────────────────────────────────
  // 1. Send OTP for forget password
  // ─────────────────────────────────────────────
  async sendForgetPasswordOtp(phone: string) {
    try {
      // ✅ Phone দিয়ে user আছে কিনা check করো
      const user = await this.prisma.users.findUnique({
        where: { phone },
      });

      if (!user) {
        return {
          status: 404,
          message: 'এই নাম্বারে কোনো একাউন্ট পাওয়া যায়নি',
        };
      }

      // ✅ Real OTP generate (signup এর মতোই)
      const otp = generateOtp();

      const forgetPasswordData = JSON.stringify({
        phone,
        otp,
      });

      // ✅ Redis-এ 5 মিনিটের জন্য রাখো (signup এর মতোই TTL)
      await this.redisRepository.setWithExpiry(
        'forget_password_otp',
        phone,
        forgetPasswordData,
        300,
      );

      // ✅ SMS পাঠাও
      await this.bulkSmsService.sendOtp(phone, otp);

      return {
        status: 200,
        message: 'OTP পাঠানো হয়েছে',
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'Error sending forget password OTP',
        errorStack: error,
        context: 'AuthService - sendForgetPasswordOtp',
      });
    }
  }

  // 2. Verify OTP (শুধু check, consume না)
  // ─────────────────────────────────────────────
  async verifyForgetPasswordOtp(phone: string, otp: string) {
    try {
      // ✅ Redis থেকে stored OTP data নাও
      const storedData = await this.redisRepository.get(
        'forget_password_otp',
        phone,
      );

      if (!storedData) {
        return {
          status: 400,
          message: 'OTP মেয়াদোত্তীর্ণ হয়ে গেছে, আবার পাঠান',
        };
      }

      const parsedData = JSON.parse(storedData);

      if (parsedData.otp !== otp) {
        return {
          status: 400,
          message: 'ভুল OTP',
        };
      }

      // ⚠️ এখানে consume/delete করছি না — শুধু validity check
      // পরের step (resetPassword) এ আবার verify + consume হবে

      return {
        status: 200,
        message: 'OTP verified',
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'Error verifying forget password OTP',
        errorStack: error,
        context: 'AuthService - verifyForgetPasswordOtp',
      });
    }
  }
  async resetPassword(dto: ResetPasswordDto) {
    try {
      const { phone, otp, newPassword } = dto;

      const user = await this.prisma.users.findUnique({
        where: { phone },
      });

      if (!user) {
        return {
          status: 404,
          message: 'এই নাম্বারে কোনো একাউন্ট পাওয়া যায়নি',
        };
      }

      // ✅ Redis থেকে stored OTP data আবার নাও
      const storedData = await this.redisRepository.get(
        'forget_password_otp',
        phone,
      );

      if (!storedData) {
        return {
          status: 400,
          message: 'OTP মেয়াদোত্তীর্ণ হয়ে গেছে, আবার পাঠান',
        };
      }

      const parsedData = JSON.parse(storedData);

      if (parsedData.otp !== otp) {
        return {
          status: 400,
          message: 'ভুল OTP',
        };
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await this.prisma.users.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });

      // ✅ OTP consume — reuse আটকানোর জন্য delete করে দাও
      await this.redisRepository.delete('forget_password_otp', phone);

      return {
        status: 200,
        message: 'Password সফলভাবে পরিবর্তন হয়েছে',
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'Error resetting password',
        errorStack: error,
        context: 'AuthService - resetPassword',
      });
    }
  }

  async registerPushToken(dto: RegisterPushTokenDto, issuer: Users) {
    try {
      // নিশ্চিত করি যে token register করা user SUPER_ADMIN
      const user = await this.prisma.users.findUnique({
        where: { id: issuer.id },
        include: { roleInfo: true },
      });

      if (!user || user.roleInfo?.role !== 'SUPER_ADMIN') {
        return {
          status: 403,
          message: 'Only SUPER_ADMIN can register push tokens',
        };
      }

      // একই device-এর পুরোনো token এবং অন্য user/device-এ
      // থাকা একই token সরিয়ে নতুন token সংরক্ষণ করি।
      await this.prisma.$transaction(async (tx) => {
        await tx.adminPushToken.deleteMany({
          where: {
            OR: [
              {
                userId: user.id,
                deviceId: dto.deviceId,
              },
              {
                fcmToken: dto.fcmToken,
              },
            ],
          },
        });

        await tx.adminPushToken.create({
          data: {
            userId: user.id,
            deviceId: dto.deviceId,
            fcmToken: dto.fcmToken,
            platform: dto.platform || 'Web',
          },
        });
      });

      return {
        status: 200,
        message: 'Push token registered successfully',
      };
    } catch (error) {
      return await this.errorlogger.errorlogger({
        errorMessage: 'Error registering push token',
        errorStack: error,
        context: 'AuthService - registerPushToken',
      });
    }
  }
}
